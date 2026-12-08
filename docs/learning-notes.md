# Learning Notes

## Phase 0 — Foundation

### Why a modular monolith?
One deployable, one database, clear domain modules. Order/payment/inventory flows
need shared transactions; splitting into services now would add complexity without
benefit. Each `apps/<domain>` keeps its own models, serializers, services, selectors.

### Why a custom User model before any migration?
Django's `AUTH_USER_MODEL` is baked into migrations. Switching away from the default
`auth.User` after tables exist requires painful data migrations. We define
`accounts.User` (with a `role`) up front; the full auth flow lands in Phase 1.

### Settings split
`config/settings/base.py` holds shared config; `dev.py` and `prod.py` override.
Values that vary (secret key, DB URL, allowed hosts) come from environment variables
via `django-environ`, so secrets never live in source.

### Health check endpoint
`GET /api/health/` opens a DB connection and pings Redis, returning `200` only if
both succeed. This gives Docker and monitoring a single readiness signal and is the
first proof the whole stack is wired together.

### How the request flows
Browser → `fetch('http://localhost:8000/api/health/')` → Django URL → view →
PostgreSQL + Redis → JSON. In development the three frontends call the API over
`localhost` (the browser's host), while inside the backend container the DB/Redis
hosts are the Compose service names (`postgres`, `redis`).

### Docker networking
Containers reach each other by service name on the Compose network. Host tools use
published ports (`localhost:8000`, `:3000`, `:5173`, `:5174`). Two different
hostnames, same service — a common source of confusion.

### Exercise
- Change the health endpoint to also report the PostgreSQL server version.
- Break `REDIS_URL` and confirm the endpoint returns `503` with a Redis error.

## Phase 1 — Authentication and Authorization

### Email as the login identifier
We replaced `AbstractUser` with `AbstractBaseUser + PermissionsMixin` so
`USERNAME_FIELD = "email"` and there is no username. The custom `UserManager` must
implement `create_user`/`create_superuser` because Django's helpers assume a
`username`. Doing this **before** there is production data is why the migration was
reset now rather than later.

### `AbstractBaseUser` vs `AbstractUser`
`AbstractUser` ships username, first/last name, email and admin flags. We wanted to
own the identity fields, so we used `AbstractBaseUser` (just password + last_login)
plus `PermissionsMixin` (is_staff/is_superuser/groups/permissions) and declared our
own fields. `is_staff` still exists because the Django admin needs it.

### Access vs refresh tokens
The access token is short-lived and sent on every request; the refresh token is
long-lived and only used to mint new access tokens. With `ROTATE_REFRESH_TOKENS`
and `BLACKLIST_AFTER_ROTATION`, each refresh issues a new pair and invalidates the
old one — so a stolen refresh token stops working once the real client refreshes.
Logout explicitly blacklists the refresh token.

### Two kinds of email tokens
- Verification uses `django.core.signing` (`TimestampSigner`): the token embeds the
  user id and a timestamp, and we reject anything older than 3 days. No DB row.
- Password reset uses `default_token_generator`: the token is valid only while the
  user's password hash and `last_login` are unchanged, so resetting invalidates it.

### Services, not fat views
Registration, login, verification, reset and profile updates live in
`apps/accounts/services.py`. Views/serializers only validate and delegate. Business
errors raise DRF `ValidationError`, which serializes to the standard `400` shape.

### Why the frontend guard is not security
`ProtectedRoute` and the role checks in React only decide what to *render*. Anyone
can edit `localStorage` or call the API directly, so every authorization decision is
repeated on the backend via permission classes. The client guard is UX.

### Auto token refresh
`apiRequest` attaches the access token; on `401` it calls the refresh endpoint once
(shared across concurrent requests), stores the rotated pair, and retries. If refresh
fails, tokens are cleared and the user is treated as logged out.

### Migration reset lesson
Because Phase 0's `accounts.User` still had `username`, Phase 1's schema was
incompatible. With no real data, the clean fix was: delete the migration, drop and
recreate the schema, regenerate `0001_initial`, then re-apply all migrations
(including `token_blacklist`). In a live system this would be a multi-step data
migration instead.

### Exercise
- Call a protected endpoint with an expired access token and confirm the client
  refreshes transparently, then with a blacklisted refresh token and confirm logout.
- Add `IsAdminRole` to a dummy endpoint and verify a seller gets `403`.

## Phase 2 — Catalog (categories, brands, products)

### Three apps, not one
The plan splits taxonomy (`categories`), labeling (`brands`) and the product itself
(`catalog`) into separate apps. Each owns its models, selectors, services and URLs;
`catalog` imports the other two through foreign keys. Small modules with clear
boundaries stay easy to reason about as the marketplace grows.

### One endpoint, two audiences
`/api/products/` is public for `GET` and admin-only for writes. The view switches
permissions by HTTP method (`get_permissions`) and the queryset by role
(`get_queryset`): anonymous/customers see only `active`, admins see drafts too.
This keeps URLs simple while keeping every rule server-side — the frontend is never
the authority.

### Visibility vs permission
These are different concerns:

- **Permission** answers "may this user write?" → `IsAdminRole` on unsafe methods.
- **Visibility** answers "which rows may this user see?" → active-only for the
  public, everything for admins, enforced in the queryset so drafts return `404`.

### Slugs: generate once, keep stable
On create we derive a slug from the name and add `-2`, `-3` on collision
(`unique_slug`). On update we deliberately **do not** regenerate the slug when the
name changes, so existing links keep working. An explicitly supplied slug is
validated for uniqueness.

### SKU is unique per seller, not globally
Two sellers may legitimately use the same internal code. The database enforces
`UNIQUE (seller, sku)`; the service additionally raises a field-level `400`. DRF's
auto unique-together validator produced a `non_field_errors` message, so we disabled
it on the write serializer and kept the clearer service error.

### Money and invariants
Prices are `DecimalField`, never floats. Rules are enforced twice: serializer/service
for friendly `400`s and `CheckConstraint`s for database integrity
(`price > 0`, `compare_at_price IS NULL OR >= price`). Defense in depth means bad
data cannot slip in through a script or admin shell either.

### Self-referential tree without infinite loops
Categories point at a parent. Moving a category under itself or a descendant would
create a cycle, so `_validate_parent` walks the subtree and rejects it. The descendant
filter for products uses a breadth-first walk with a `visited` set for the same
reason. Tree building happens once in the selector (plain dicts) rather than issuing a
query per level.

### Delete semantics matter
`Product.category` is `PROTECT`: a category with products cannot be deleted, and the
service gives a clear message. `Product.brand` is `SET_NULL`: removing a brand keeps
the products. Category deletion is also blocked while subcategories exist, to avoid
accidental cascade deletes.

### Nested images with replace semantics
A product's `images` are sent as a list. On update, providing `images` replaces the
whole set (omit to keep them) — predictable compared to per-image diffing. The
service guarantees at most one primary image, defaulting to the first.

### Exercise
- Add a `max_price` test that mixes public and admin visibility.
- Try creating a product with the same SKU for two different sellers and explain the
  database result.
- Move a category under its grandchild and read the `400` message.

## Phase 3 — Seller Management

### Profile is not the role
A store (`SellerProfile`) and the account role are deliberately separate. Applying
creates a `pending` profile but the user is still a `customer`; only an admin
approval flips `role` to `seller` in the same transaction. That keeps "who may sign
in where" (role) apart from "is this shop open" (status), and makes rejection safe.

### Onboarding is a small state machine
`pending → approved`, `pending → rejected`, `approved → suspended`,
`suspended → approved`. Each transition has side effects in one service:
approval stamps `approved_at` and promotes the user; suspension/rejection archives
active products. Keeping transitions in `services.set_status` means the API, the
Django admin action and any future job share the same rules.

### Inject identity, don't trust the payload
Sellers send product writes without a `seller` field (or with a wrong one). The
serializer overwrites it with `request.user`. On update/delete the view re-checks
ownership after fetching the object. This is the same defense-in-depth idea as
price `CheckConstraint`s: a crafted request should not be able to cross stores.

### Role alone is not enough
`IsSeller` says "this is a seller account". `IsApprovedSeller` adds "and the store
is approved", which is what product writes need. Splitting the two avoids blocking
a suspended seller from reading their dashboard while still stopping them from
publishing.

### Signals for invariants, migrations for history
Every seller account should have a store, so a `post_save` signal creates an
approved profile when a seller user is saved. Signals do not run for rows that
already exist, so a data migration backfilled the sellers created in earlier
phases. Use signals for "always true going forward", migrations for "fix the past".

### Two UIs, one contract
The seller portal and admin portal are thin: TanStack Query fetches, forms send
JSON, and every rule (ownership, status, validation) stays in Django. The admin
portal only calls `/sellers/{slug}/manage/`; the seller portal only touches
`/sellers/me/` and `/products/`. Clear endpoints keep the portals from growing
business logic of their own.

### Exercise
- Suspend the demo seller in the admin portal and explain why the product disappears
  from the public list but still exists in the database.
- Send a seller product create request with `seller` set to another user and verify
  whose id ends up on the row.
- Add a `rejected → pending` re-application test and check the role stays
  `customer`.

## Phase 4 — Inventory Management

### Store counters, derive status
The database keeps three things that must always be true (`quantity`,
`reserved_quantity`, flags). Everything else — available units and the
in_stock/low_stock/out_of_stock/backorder label — is computed from those counters at
read time. Storing a status column would let it drift out of sync after every
adjustment; a property cannot.

### On-hand vs reserved
`quantity` is what is physically in the warehouse; `reserved_quantity` is stock
already promised to carts or orders. Available = `quantity - reserved_quantity`.
Selling must check **available**, not on-hand, or two checkouts can promise the same
last unit. The `CheckConstraint` only lets reservations exceed on-hand stock when
`allow_backorder` is explicitly true.

### An append-only ledger
Every stock change writes a `StockMovement` with deltas and before/after snapshots.
The rows are never edited. That gives an audit trail ("who removed 3 units and why"),
lets you reconstruct history, and keeps the live counters simple: current stock is
the latest snapshot, not a sum you must recompute on every read.

### Row locks for concurrent reserves
`reserve_stock` reloads the inventory with `select_for_update()` inside a
transaction before checking availability. Without the lock, two requests can both
read "1 available" and both reserve it. The service is not exposed over HTTP: cart
and order phases will call it inside their own transactions, so the hold and the
order creation commit together or not at all.

### Signals and backfills, again
New products get an inventory row from a `post_save` signal so the invariant is
always true going forward. Products that already existed need history repaired, so a
data migration created their rows once. Same pattern as seller profiles in Phase 3:
signals guard the future, migrations fix the past.

### Exercise
- Set a product to 10 units, reserve 4 in the shell, then try `PATCH` quantity to 2
  and read the validation error. Enable backorders and try again.
- Reserve stock with two concurrent shell sessions and explain why the second one
  blocks briefly instead of overselling.
- Mark a product `track_inventory=False` and explain its `stock_status` and what
  `reserve_stock` does.
