# Architecture

## Style: Modular Monolith

ShopSphere starts as a single Django deployable split into domain modules (`apps/*`).
Each module owns its models, serializers, services, selectors, permissions and URLs.
We do **not** split into microservices early: transactions that span orders, payments,
inventory and settlements are far simpler inside one database and one process.

```
Browser
  │
  ├── storefront (Next.js 15, SSR/SEO)      :3000
  ├── seller-portal (Vite + React SPA)      :5173
  └── admin-portal  (Vite + React SPA)      :5174
                  │  REST / JSON (JWT)
                  ▼
        Django + DRF (config/, apps/)        :8000
                  │
        ┌─────────┴──────────┐
        ▼                    ▼
   PostgreSQL 16         Redis 7 ─────► Celery (later)
        │
   MinIO / S3 (later, optional profile)
```

## Backend layering

```
urls → APIView / ViewSet
          → serializer (validate input)
          → service (business logic, transactions)
          → selector (read queries)
          → model / PostgreSQL
```

Rules:
- Views are thin. No business logic in views or serializers.
- Writes and multi-table operations run inside `transaction.atomic`.
- Reads use selectors to keep query logic reusable and N+1 free.

## Apps (created in their own phases)

`common` (health/base), `accounts` (custom User), `customers`, `sellers`, `catalog`,
`categories`, `brands`, `inventory`, `pricing`, `promotions`, `cart`, `wishlist`,
`orders`, `payments`, `shipping`, `returns`, `reviews`, `marketplace`,
`notifications`, `reporting`.

`common`, `accounts`, `categories`, `brands`, `catalog`, `sellers`, `inventory`,
`cart` and `wishlist` exist so far.

- `accounts` (Phase 1): email login, roles, profiles, JWT and email/password flows.
- `categories` / `brands` / `catalog` (Phase 2): taxonomy and product data.
- `sellers` (Phase 3): store profiles, applications and approval status.
- `inventory` (Phase 4): per-product stock, reservations and movement history.
- `cart` / `wishlist` (Phase 6): per-user carts and saved products.

Other apps are added in their own phases.

## Catalog model (Phase 2)

```
Category (self-FK parent)          Brand
        ▲                            ▲
        │ PROTECT          SET_NULL  │
      Product ──1:N──► ProductImage
        ▲
        │ FK
      User (role=seller)
```

- Products belong to a seller account, reference one category and an optional
  brand. Stock now lives in `inventory` (Phase 4); pricing history and promotions
  arrive with the promotions phase.
- Public reads expose active records only; admins see everything. Writes are open
  to admins and approved sellers (own products only).

## Seller model (Phase 3)

```
User (role=customer|seller|admin) ──1:1──► SellerProfile
                                              │ status: pending/approved/
                                              │         suspended/rejected
                                              ▼
                                       User.products (seller FK)
```

- The store profile is separate from the user record: a customer can apply and
  keep their role while the store waits in `pending`.
- Approving promotes the user to `seller`; suspension keeps the role but
  `IsApprovedSeller` blocks product writes until reinstated.
- Seller accounts are auto-provisioned with an approved profile by a signal; a data
  migration backfilled sellers that existed before the app.
- Public store reads expose approved profiles only; admins see every status.
- Suspending/rejecting a store archives its active products in the same transaction.

## Inventory model (Phase 4)

```
Product ──1:1──► Inventory ──1:N──► StockMovement
   │                 (quantity,       (type, deltas,
   │                  reserved,        before/after,
   │                  threshold,       actor, note)
   │                  flags)
   └── stock_status / available_quantity derived in the API
```

- One inventory row per product, created by a `post_save` signal; a data migration
  backfilled older products. A `CheckConstraint` keeps `reserved_quantity` at or
  below `quantity` unless `allow_backorder` is true.
- Every change goes through `apps.inventory.services`, inside transactions, and
  writes a `StockMovement` row. The ledger is append-only: audit and future
  reconciliation read it, nothing updates or deletes movements.
- **Reserved** stock is server-managed. Admins/sellers can set on-hand stock and
  adjustments; `reserve_stock` / `release_stock` are service calls used by carts
  and later by order flows. There is no endpoint that accepts `reserved_quantity`.
- Status is derived, not stored: untracked products read `in_stock`; tracked rows
  compute low/out/backorder from availability, threshold and the backorder flag.
- Sellers only see and edit stock for their own products. Product responses embed
  `stock_status` and `available_quantity` so listings can show availability.

## Cart and wishlist (Phase 6)

```
User ──1:1──► Cart ──1:N──► CartItem ──N:1──► Product
  │                              │
  │                              └── reserved_quantity (units held by this line)
  └──1:N──► WishlistItem ──N:1──► Product
```

- Carts are authenticated-user-only for now; guest carts can be layered on later
  without changing the inventory contract.
- `CartItem.quantity` is what the customer requested; `reserved_quantity` records
  how many units this line actually holds in `Inventory.reserved_quantity`.
  Keeping both lets tracking/backorder settings change without releasing another
  user's stock.
- Add/increase reserves the delta through `apps.inventory.services`; decrease/remove
  releases only the held units. Writes lock the cart row first, then the line, so
  concurrent changes for one user serialize and overselling is prevented by the
  inventory row lock.
- Views are thin: cart/wishlist serializers handle shape, services handle all
  mutations, and selectors preload product/inventory/image data.
- Checkout will convert cart reservations into order reservations in Phase 8; until
  then reservations persist until the line is removed or the cart is cleared.

## Catalog request flow (Phase 2/3)

```
GET /api/products/?mine=true
  → ProductViewSet.get_queryset
      → selectors.product_queryset (visibility by role)
      → selectors.filter_products (filters, descendants, ordering)
  → ProductListSerializer (paginated)
```

Writes go `view → serializer → services` (atomic), with slug/SKU/price rules and
image syncing owned by the services layer. Sellers have the `seller` field injected
from the JWT; ownership is checked again when fetching the object.

Inventory follows the same flow: `InventoryViewSet` scopes reads by role, then
`services.update_inventory` / `adjust_quantity` validate and record a movement.
Product reads `select_related("inventory")` so stock fields do not add N+1 queries.

## Authentication flow (Phase 1)

```
Browser ── POST /api/auth/login/ ──► Django (simplejwt)
        ◄── { access, refresh, user } ──
Browser ── GET /api/... (Authorization: Bearer <access>) ──► Django
        ◄── 401 (expired) ──
Browser ── POST /api/auth/token/refresh/ { refresh } ──► Django (rotate + blacklist)
        ◄── { access, refresh } ──  retry original request
```

- Views delegate to `services`; permission classes enforce roles server-side.
- Email verification / password reset send console emails in development whose
  links point at the storefront (`FRONTEND_URL`).

## Frontends

- **storefront**: Next.js App Router; server components for SEO pages, client
  components for interactivity. Talks to Django over `NEXT_PUBLIC_API_BASE_URL`.
- **seller-portal / admin-portal**: Vite SPAs with React Router, TanStack Query,
  React Hook Form + Zod. Talk to Django over `VITE_API_BASE_URL`.

Frontends never re-implement business rules; the API is the source of truth.

## Runtime topology (development)

Everything runs in Docker Compose (`docker-compose.yml`): `postgres`, `redis`,
`backend`, `storefront`, `seller-portal`, `admin-portal`. `minio` is under the
optional `storage` profile because media storage is not needed yet.

## Planned production topology (Phase 19)

Nginx reverse proxy → Gunicorn (Django) + MinIO/S3 + PostgreSQL + Redis,
static assets via Nginx/CDN. Added later; not part of the current phases.
