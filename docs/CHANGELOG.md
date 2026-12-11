# Changelog

All notable changes are documented here. Format loosely follows Keep a Changelog.

## [Unreleased]

### Added — Phase 0: Foundation and Environment Setup
- Monorepo layout: `backend/`, `frontend/{storefront,seller-portal,admin-portal}`, `docs/`.
- Django 5.2 LTS project (`config/`) with split settings (base/dev/prod) and
  environment-driven configuration via `django-environ`.
- Custom `accounts.User` model with `role` (customer/seller/admin) and initial migration.
- `apps.common` with `GET /api/health/` (checks PostgreSQL and Redis).
- DRF, drf-spectacular (Swagger at `/api/docs/`), django-filter, CORS configured.
- `docker-compose.yml` running PostgreSQL 16, Redis 7, Django, and three frontends
  (Next.js 15, Vite 6 ×2) with live reload.
- MinIO defined under an optional `storage` profile.
- Health-check landing pages in all three frontends calling the API.
- pytest smoke test for the health endpoint.
- Documentation skeleton and Phase 0 notes.

### Added — Phase 1: Authentication and Authorization
- Email-based `User` model (`USERNAME_FIELD = "email"`, no username) with `role`,
  `is_email_verified`; `Profile` model auto-created via a `post_save` signal.
- Custom `UserManager` (`create_user` / `create_superuser`) keyed on email.
- JWT auth via `djangorestframework-simplejwt`: access (15 min) + refresh (7 days),
  rotation with blacklist; `token_blacklist` app enabled.
- Endpoints under `/api/auth/`: register, login, logout, token refresh, profile
  (GET/PATCH), verify-email, resend-verification, password-reset (request/confirm).
- Email verification with `django.core.signing` (3-day expiry) and password reset
  with `default_token_generator`; console email backend in development.
- Role permission classes (`IsCustomer`, `IsSeller`, `IsAdminRole`, `HasRole`,
  `IsEmailVerified`); superusers bypass role checks.
- Migration reset: old `accounts` migration removed, DB schema rebuilt, new
  `0001_initial` (User + Profile) applied.
- Backend tests: 22 passing (health, auth flows, permissions).
- Storefront: typed API client with auto token refresh, `AuthProvider`, site
  header, and pages for login, register, account, verify-email, forgot/reset
  password (React Hook Form + Zod).
- Seller portal: login, `AuthProvider`, `ProtectedRoute` (seller/admin), dashboard.
- Admin portal: login, `AuthProvider`, `ProtectedRoute` (admin only), dashboard.
- Fixed invalid `.eslintrc.json` in the storefront (was JavaScript in a `.json`
  file); `next lint` now clean.

### Fixed — Phase 1
- Storefront production build now lints without config errors.

### Added — Phase 2: Category, Brand and Product Management
- New apps: `categories`, `brands`, `catalog` (registered in `INSTALLED_APPS`).
- `Category`: self-referential tree with unique slug, `is_active`, `ordering`;
  `/api/categories/tree/` nested read; cycle-safe reparenting; deletion blocked
  while subcategories or products exist.
- `Brand`: name/slug/logo/description/active with admin CRUD.
- `Product`: seller FK, category (PROTECT), optional brand (SET_NULL), SKU unique
  per seller, `Decimal` price, optional compare-at price, currency, draft/active/
  archived status, featured flag; DB check constraints for price invariants.
- `ProductImage`: ordered, one primary per product, managed with the product.
- Public read-only catalog (`AllowAny`) with visibility rules (active categories,
  brands and products only; drafts 404 publicly). Admin-only writes via JWT and
  `IsAdminRole`; admins see inactive/draft records.
- Product filters: category (includes descendants), brand, text search, price
  range, featured, seller, ordering; paginated product lists.
- Shared helpers: `unique_slug`, `user_is_admin`, `DefaultPagination`.
- Django admin registrations for all catalog models.
- Tests: 36 new (58 total) covering slugs, tree safety, permissions, SKU/price
  rules, visibility, filters and image management.
- Seeded a demo catalog in development (Electronics > Audio, brand Acme, a
  featured headphone product).

### Added — Phase 3: Seller Management
- New `sellers` app with `SellerProfile` (store name/slug, tagline, description,
  logo, support email, phone, status, `approved_at`); one store per seller account.
- Seller profiles are auto-created (approved) for seller accounts via a `post_save`
  signal, plus a data migration backfilling existing sellers.
- Onboarding workflow: customers apply with `POST /api/sellers/apply/`; the account
  keeps the `customer` role and a `pending` store until an admin approves it, which
  promotes the user to `seller`.
- Admin decisions via `PATCH /api/sellers/{slug}/manage/` (`approved`, `suspended`,
  `rejected`) and Django admin actions; suspension/rejection archives active products.
- Public storefront reads (`GET /api/sellers/`, `/api/sellers/{slug}/`) expose
  approved stores only; admins see every status.
- Seller self-service store profile via `GET/PATCH /api/sellers/me/`
  (`IsSeller`); status cannot be changed from this endpoint.
- New permissions `IsApprovedSeller` and `IsAdminOrApprovedSeller`.
- Product writes opened to approved sellers with ownership enforcement: sellers
  create products under their own account (the `seller` field is injected
  server-side) and can only update/delete their own products.
- `GET /api/products/?mine=true` lets sellers list their own products including
  drafts; seller visibility now includes their own drafts on detail reads.
- Seller portal: app layout/nav, dashboard with store status and product count,
  store profile editor, and full product CRUD (category/brand selects, image URLs,
  draft/active/archived).
- Admin portal: sellers list with status filters and approve/suspend/reject actions.
- Tests: 14 new (72 total) for onboarding, status side effects, store visibility,
  seller self-service and product ownership.
- Demo data: renamed the seller store to `shopsphere-seller` and added a pending
  `demo-customer-store` application for the admin review flow.

### Added — Phase 4: Inventory Management
- New `inventory` app with `Inventory` (one-to-one with `Product`) holding on-hand
  and reserved quantities, low-stock threshold, `track_inventory` and
  `allow_backorder` flags; DB check constraint keeps reservations at or below
  on-hand stock unless backorders are allowed.
- Append-only `StockMovement` ledger records restocks, adjustments, reservations,
  releases (and future sales/returns) with before/after snapshots and actor.
- Derived `available_quantity` and `stock_status`
  (`in_stock`/`low_stock`/`out_of_stock`/`backorder`) exposed in the API.
- Inventory rows are auto-created for every product through a `post_save` signal;
  a data migration backfilled products created before the app.
- Services for settings updates, signed adjustments, reserve/release and movement
  recording, all transactional; reserved stock cannot be set through the API.
- Inventory API: list/detail by product slug, `PATCH` stock settings,
  `POST /api/inventory/{slug}/adjust/`. Reads allow admins and sellers (own
  products); writes require an approved seller or an admin.
- Filters for search, low/out-of-stock, backorder and seller (admin), with ordering;
  product responses now include `stock_status` and `available_quantity`.
- Seller portal inventory page (stock table, settings form, quick adjustments) and
  admin portal inventory page (all sellers, filters, search, edit/adjust).
- Tests: 12 new (84 total) for auto-creation, statuses, permissions, ownership,
  reservations, adjustments, filters, untracked stock and backorders.
- Demo stock: headphones product set to 30 units via a live smoke test.

### Added — Phase 5: Customer Storefront
- Server-side catalog fetchers using `API_INTERNAL_URL`, with browser API calls
  using `NEXT_PUBLIC_API_BASE_URL`.
- Home page with hero, featured products (up to 8), category shortcuts, latest
  products, seller spotlight, value props and newsletter section.
- Product listing with pagination, search, category/brand/price/featured filters
  and ordering; product detail with gallery, discount pricing, availability,
  seller/store links, description and related products.
- Seller directory and store detail pages backed by the public seller API.
- Shared storefront layout/header/footer, product cards, stock badges, money and
  seller formatting, plus loading, error and not-found states.
- Storefront lint and production build pass; public pages smoke-tested live.

### Added — Phase 6: Shopping Cart and Wishlist
- New `cart` app: one cart per user, one line per product, quantity capped at 99,
  and transactional services with cart/line row locks.
- Cart lines reserve inventory through `reserve_stock`; quantity decreases,
  removals and cart clears release only the units that line still holds. Inactive
  products cannot be added, and available stock limits prevent overselling.
- Cart API (`GET/DELETE /api/cart/`, `POST /api/cart/items/`,
  `PATCH/DELETE /api/cart/items/{id}/`) returning the full cart after mutations.
- New `wishlist` app with per-user, idempotent saved products and list/add/remove
  endpoints by product slug.
- Storefront commerce provider loads cart/wishlist after sign-in and resets on
  logout; header count badges, product-card/detail add-to-cart and wishlist actions.
- New `/cart` and `/wishlist` pages with signed-out states, quantity controls,
  removal/clearing, stock badges and totals; login supports a safe `?next=` target.
- Backend tests: 15 new (101 total); storefront lint and production build pass;
  authenticated cart/wishlist flows smoke-tested live.

### Added — Phase 7: Promotions and Discounts
- New `promotions` app with admin-managed `Promotion` and `Coupon` models and
  migrations.
- Automatic promotions support percentage or fixed discounts, `all`, `product`,
  `category`, `brand` and `seller` scopes, validity windows, priority and an active
  flag; DB constraints enforce positive values, percentage caps, date ordering and
  exactly one target for scoped promotions.
- Promotion pricing never stacks: the best single matching promotion wins (highest
  amount, then priority, then id), and all money is quantized as `Decimal` to two
  places with `ROUND_HALF_UP`.
- Coupon codes are uppercase, currency-aware and validate active state, dates,
  minimum order and optional maximum discount. Coupons apply to the cart subtotal
  after automatic discounts and require a single currency.
- Product responses now add `effective_price`, `discount_amount`,
  `discount_percent` and a `promotion` summary while keeping `price` as the base
  list price.
- Cart responses add line-level `unit_price`, `line_subtotal`, `discount_amount`
  and `line_total`, plus cart `totals.discount`/`totals.total` and a `coupon`
  summary with `coupon_message`.
- Cart coupon endpoints: `POST /api/cart/coupon/` and
  `DELETE /api/cart/coupon/`; coupons are cleared when the cart becomes empty.
- Admin-only CRUD API for `/api/promotions/` (lookup by slug) and `/api/coupons/`,
  with Django admin registrations and search/scope/active filters.
- Storefront shows effective prices, struck-through originals, promotion badges and
  coupon apply/remove controls with error/success messages in the cart.
- Admin portal gains a Promotions page with promotion/coupon tabs, stats, forms,
  target option queries and delete confirmations.
- Cart and catalog tests updated; 8 new promotions/coupon tests added. Full backend
  suite: 109 passing. Storefront lint/build and admin portal typecheck/build pass.
- Live smoke: an admin promotion changed a product's effective price; a fixed
  coupon applied and was removed on an authenticated cart; smoke data was cleaned up.

### Added — Phase 8: Checkout and Order Management
- New `orders` app with `Order` and `OrderItem` models and migration. Orders carry a
  human-friendly `number`, customer, status, currency, money totals, shipping
  address/contact, coupon summary, cancellation metadata and timestamps.
- Order lines are immutable snapshots: product name/slug/SKU, seller name, image,
  base/effective unit price, quantity, line totals, promotion name and committed
  stock quantity. Deleting a product does not rewrite existing order lines.
- Checkout (`POST /api/orders/checkout/`) is one transaction: it locks the cart and
  lines, revalidates active products, reservation/quantity agreement and a
  single-currency total, commits held stock through `inventory.services`, creates the
  order/lines and clears the cart. Orders start `pending`.
- Status workflow: `pending` → `confirmed`/`cancelled`, `confirmed` →
  `processing`/`cancelled`, `processing` → `shipped`/`cancelled`, `shipped` →
  `delivered`; delivered and cancelled are terminal. Cancellation restocks only the
  units a line committed and records actor, time and reason.
- Customer API: list/detail/cancel under `/api/orders/`; admin API under
  `/api/admin/orders/`; seller API under `/api/seller/orders/` with seller-only line
  items, seller totals, and blocked status changes on mixed-seller orders. Lists are
  paginated and filterable by status/search/date.
- Default pagination added to all order viewsets; fixed cart locking for checkout by
  removing a nullable `coupon` join from `select_for_update`.
- Storefront: `/checkout` form, `/orders` history, `/orders/{number}` detail with
  status badges, cancellation and a cart checkout CTA plus Orders navigation.
- Admin portal: `/orders` list/detail with stats, filters, search and status actions.
- Seller portal: `/orders` list/detail with revenue summary, seller-only items and
  status actions.
- Tests: 8 new order tests (117 total) covering checkout snapshots/stock commit,
  auth/empty/multi-currency/inactive-product errors, customer/admin/seller scoping,
  permissions, status transitions and list filters. Full backend suite,
  `manage.py check`, storefront lint/build and both portal typecheck/build pass.
- Live smoke: customer checked out 1 unit, seller confirmed, admin moved it to
  processing, and customer cancellation returned stock to 30 units/30 available.

### Added — Phase 9: Payment Gateway
- New `payments` app with `Payment` and idempotent `PaymentEvent` models and
  migrations. Orders gained `payment_status` and `paid_at`.
- Provider abstraction with a signed sandbox gateway (`provider=sandbox`) that
  mirrors a live provider's create-intent + webhook flow without moving money.
- Payment attempts are server-priced from the order, owner-scoped, limited to
  payable orders and reuse an open `created` attempt. Zero-total orders auto-pay.
- HMAC-SHA256 webhook verification over the raw body, unique
  `(provider, event_id)` replay protection, amount/currency validation and atomic
  payment + order updates. Invalid signatures return `401`; mismatches are ignored.
- Customer API: `POST/GET /api/payments/orders/{order_number}/`,
  `GET /api/payments/{reference}/`,
  `POST /api/payments/{reference}/sandbox/` (`success`/`failure`); admin API:
  `/api/admin/payments/`.
- Settings: `PAYMENT_PROVIDER`, `PAYMENT_WEBHOOK_SECRET`,
  `PAYMENT_WEBHOOK_HEADER`, `PAYMENT_SANDBOX_ENABLED` (forced off in production).
- Cancelling an unpaid order cancels open payment attempts.
- Storefront `/orders/{number}/pay` page with retry/failure states, checkout now
  continues to payment, and order list/detail show payment status.
- Admin `/payments` reporting page plus payment status in admin/seller order views.
- Tests: 9 new payment tests (126 total) covering ownership, idempotency, sandbox
  success/failure/retry, signatures, replays, amount mismatch, free orders,
  cancellation and admin permissions. Backend suite/check and all three production
  frontend builds pass.

### Changed — Featured product curation
- `is_featured` is now admin-managed. Sellers cannot feature their own products:
  creates force the flag off and seller updates preserve the admin-set value.
- Added an admin portal Catalog page with search, status/featured filters, pagination,
  and feature/unfeature controls.
- Added regression tests for seller denial and admin control of featured products.
