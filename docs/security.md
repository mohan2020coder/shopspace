# Security

## Phase 0 baseline

- Secrets come from environment variables (`backend/.env`, git-ignored). `.env`
  files are excluded from git; only `.env.example` is committed.
- Passwords use Django's hashing (PBKDF2 by default) — no plain text.
- Custom `User` model established before the first migration.
- CORS: development allows the three local origins; production will use an
  explicit allow-list only (`CORS_ALLOW_ALL_ORIGINS = False`).
- Production settings module enables HTTPS redirect, secure cookies, HSTS and
  proxy SSL header handling (finalized in Phase 19).
- No credentials or card data stored in the repo.

## Phase 1 — Authentication and authorization

- Passwords hashed with Django's PBKDF2; never logged or returned.
- JWT via simplejwt: short-lived access tokens (15 min), long-lived refresh tokens
  (7 days), **rotation + blacklist** so a revoked refresh token cannot be reused.
- Logout blacklists the refresh token server-side.
- Email verification uses a signed, time-limited token (3 days). Password reset
  uses Django's `default_token_generator` (uid + token, time-limited).
- Password-reset requests always return a generic response, avoiding account
  enumeration.
- Role-based permissions enforced on the backend (`customer`/`seller`/`admin`);
  `IsEmailVerified` guards sensitive actions; superusers bypass role checks.
- Development email uses the console backend (links printed to the API logs, not
  sent), so no SMTP secrets are needed yet.

### Known tradeoff
- Tokens are stored in browser `localStorage`, which is simple but readable by any
  XSS on the origin. Moving to HttpOnly, `SameSite` cookies with CSRF protection
  is a planned hardening step before production (Phase 18/19).

## Phase 2 — Catalog

- Catalog writes (categories, brands, products, images) are restricted to admins
  (`IsAdminRole`); reads are public but filtered to active records. Drafts and
  archived products are invisible to non-admins, including by direct slug lookup.
- Input is validated at the serializer and service layers: slug uniqueness, SKU
  uniqueness per seller, `price > 0`, `compare_at_price >= price`. Matching DB
  `CHECK` constraints back the rules up at the storage layer.
- Product images are stored as external URLs for now (no upload/parsing surface).
  When real uploads land, they must be validated (type, size) before storage.
- Tree reparenting rejects self/descendant cycles, preventing corrupt hierarchies.
- Category deletion is blocked while products/subcategories exist (PROTECT-style
  safety) to avoid unintended cascades.

## Phase 3 — Seller management

- Applying for a store does **not** grant seller powers: the account stays
  `customer` and the store stays `pending` until an admin approves it. Approval is
  the only path that promotes the role, and it happens server-side.
- Writes are gated by `IsAdminOrApprovedSeller`; `IsApprovedSeller` additionally
  requires the store's status to be `approved`, so suspended sellers keep read
  access but cannot create or change products.
- Object-level ownership is enforced twice: sellers can only find their own
  products in the queryset (their own drafts included), and update/delete re-check
  `product.seller_id == request.user.id` before touching the row.
- The `seller` field on product writes is injected from the authenticated user for
  sellers, so a crafted payload cannot publish under another store.
- Sellers can edit only public store fields through `/api/sellers/me/`; `status` is
  ignored there and only admins can approve, suspend or reject via `/manage/`.
- Suspension/rejection archives active products transactionally, so a suspended
  store disappears from public listings without deleting catalog history.
- Public store reads filter to `approved`, so pending or rejected applications and
  their support contact details are not exposed.

## Phase 4 — Inventory

- Stock writes are gated by `IsAdminOrApprovedSeller`; reads use `IsAdminOrSeller`.
  A suspended seller can read their stock but cannot change it.
- Sellers are scoped in the queryset to products they own, and detail lookups go
  through that queryset, so another seller's product slug returns `404`.
- The API never accepts `reserved_quantity`. Reservations and releases are service
  calls that lock the inventory row (`select_for_update`) and check availability,
  which keeps carts/orders from overselling even under concurrent requests.
- Quantities are validated at the serializer and service layers: no negatives, no
  adjustments below reserved stock unless backorders are explicitly allowed, and
  adjustments cannot be zero. A DB `CHECK` constraint backs the reservation rule.
- Every change writes an append-only `StockMovement` with actor and before/after
  counts, providing an audit trail (the ledger is not editable through the API).
- Untracked stock and backorders are explicit flags rather than implicit behavior,
  so a product cannot silently accept orders beyond its configured stock policy.
- Deleting a user keeps stock history (`created_by` is `SET_NULL`); deleting a
  product removes its inventory and movements.

## Phase 7 — Promotions and coupons

- Promotion and coupon CRUD is admin-only (`IsAdminRole`); sellers and customers
  cannot create, change or disable discounts. Django admin uses the same models.
- Automatic promotions are resolved server-side; clients cannot submit a discount
  amount or select a promotion. Coupon codes are normalized and validated against
  active state, dates, currency, minimum order and maximum discount on the server.
- Promotion values are bounded (`> 0`, percentage `<= 100`) at the serializer and
  database layers, and scoped promotions must match exactly one target. Coupon
  minimum orders are non-negative and maximum discounts must be positive.
- Promotions do not stack; the best single promotion wins. Coupons apply once to
  the post-promotion subtotal and only to single-currency carts, which prevents
  ambiguous or inflated discounts.
- Pricing uses `Decimal` with `ROUND_HALF_UP` quantization; totals are recalculated
  from current data on every read rather than trusting client input.

## Phase 8 — Checkout and orders

- Checkout is authenticated and operates only on the caller's cart; it is atomic,
  locks the cart/lines, and revalidates product status, reservation/quantity
  agreement and single-currency totals before creating an order.
- Order writes accept only shipping details, cancellation reason and status changes.
  Prices, discounts, product/seller names and stock quantities are copied
  server-side into immutable snapshots; clients cannot submit or alter them.
- Customers can read and cancel only their own orders. Admin endpoints require an
  admin role. Seller endpoints require an approved seller and scope both reads and
  writes to orders containing that seller's lines; mixed-seller orders cannot be
  advanced by a seller (`can_manage_status=false`).
- The status transition table is enforced server-side for every caller. Cancellation
  restocks only the `stock_quantity` committed by each line, records
  `cancelled_by`/time/reason, and is rejected once an order is delivered.
- Order lists are paginated and filterable; serializers are read-only, so there is no
  endpoint to edit an existing order's totals or line items.

## Phase 9 - Payments

- Amounts and currency are always taken from the stored order on the server; the
  client cannot submit or influence what is charged.
- Payment creation is owner-scoped, limited to `pending`/`confirmed` orders, and
  reuses an open attempt rather than creating duplicates.
- Provider webhooks are authenticated with HMAC-SHA256 over the raw request body
  using `PAYMENT_WEBHOOK_SECRET`; invalid signatures are rejected with `401` before
  any state is read or written.
- `PaymentEvent` has a unique `(provider, event_id)` constraint, making webhook
  processing idempotent. Replays and mismatched amount/currency events are recorded
  as ignored and cannot mark an order paid.
- State changes (payment + order paid status) happen inside `transaction.atomic`
  with row locks, so concurrent webhooks cannot double-confirm an order.
- The sandbox completion endpoint is disabled unless `PAYMENT_SANDBOX_ENABLED` is
  true, and production settings force it off. Production also requires an explicit
  webhook secret.
- No card data is collected or stored; the sandbox sends only an outcome.

## Standing rules

- Authorization is enforced on the backend; frontend guards are UX only.
- Validate every request with serializers/validators.
- Never trust frontend-reported payment success — verify signatures server-side.
- Never store card details.
- Use `transaction.atomic` for orders, payments, inventory and settlements.

## Roadmap

Rate limiting, audit logs, HttpOnly-cookie token storage, file-upload validation and
dependency scanning (Phase 18). Live-provider onboarding must keep the Phase 9
signature + idempotency pattern. Seller object-level permissions landed in Phase 3, cover inventory and
seller order scoping in Phase 8, and should keep using the same queryset +
ownership-check pattern.
