# Phase Progress

Status legend: ✅ done · 🟡 in progress · ⬜ pending

| Phase | Title | Status |
|------:|-------|:------:|
| 0 | Foundation and Environment Setup | ✅ |
| 1 | Authentication and Authorization | ✅ |
| 2 | Category, Brand and Product Management | ✅ |
| 3 | Seller Management | ✅ |
| 4 | Inventory Management | ✅ |
| 5 | Customer Storefront | ✅ |
| 6 | Shopping Cart and Wishlist | ✅ |
| 7 | Promotions and Discounts | ✅ |
| 8 | Checkout and Order Management | ✅ |
| 9 | Payment Gateway | Done |
| 10 | Shipping and Delivery | done |
| 11 | Returns and Refunds | done |
| 12 | Reviews and Ratings | done |
| 13 | Marketplace Commission and Settlements | done |
| 14 | Admin Portal | done |
| 15 | Background Processing and Notifications | done |
| 16 | Advanced Search | done |
| 17 | Reporting and Analytics | done |
| 18 | Testing and Security | done |
| 19 | Production Deployment | done |
| 20 | Performance and Scalability | done |

## Phase 0 checklist

- [x] Environment inspected (Python 3.11, Docker 29, Compose v2, Node via container)
- [x] Monorepo scaffolded; docs created
- [x] Django project + split settings + env config
- [x] PostgreSQL 16 + Redis 7 running in Docker (healthy)
- [x] Custom User model + initial migration applied
- [x] `GET /api/health/` returns `200` (DB + Redis ok)
- [x] Swagger docs reachable at `/api/docs/`
- [x] Storefront (Next.js 15) builds and serves at :3000
- [x] Seller portal (Vite 6) serves at :5173
- [x] Admin portal (Vite 6) serves at :5174
- [x] CORS verified for all three origins
- [x] pytest health test passes
- [x] `manage.py check` clean
- [x] Reviewed and approved by owner → Phase 1 unblocked

## Phase 1 checklist

- [x] Email-based `User` (`USERNAME_FIELD = "email"`), no username
- [x] `Profile` model auto-created via signal; custom `UserManager`
- [x] JWT auth (simplejwt) with rotation + token blacklist on logout
- [x] Register / login / logout / profile (GET, PATCH) endpoints
- [x] Email verification (signed token, 3-day expiry) + resend
- [x] Password reset request + confirm
- [x] Role permissions (`customer`/`seller`/`admin`) with `IsEmailVerified`
- [x] Migration reset to the final email-login schema; DB rebuilt
- [x] Backend tests: 22 passing (health, auth, permissions)
- [x] Storefront auth: login, register, account, verify-email, forgot/reset password
- [x] Seller portal: login + role guard + dashboard (seller/admin)
- [x] Admin portal: login + role guard + dashboard (admin only)
- [x] Typecheck + production builds pass for all three frontends
- [x] Seeded `seller@shopsphere.test` / `admin@shopsphere.test` test accounts
- [x] Reviewed and approved by owner → Phase 2 unblocked

## Phase 2 checklist

- [x] `categories`, `brands`, `catalog` apps registered and migrated
- [x] Hierarchical `Category` (self-FK), tree endpoint, cycle-safe reparenting
- [x] `Brand` model with logo/description and active flag
- [x] `Product` (seller FK, category, brand, Decimal price, status) + `ProductImage`
- [x] Public read endpoints with active/status visibility; admins see drafts
- [x] Admin-only writes via JWT `IsAdminRole`; public reads `AllowAny`
- [x] Unique slugs (auto-suffixed); SKU unique per seller (service + DB constraint)
- [x] Price > 0 and compare-at >= price enforced (serializer + DB check)
- [x] Product filters: category (descendants), brand, `q`, price range,
      `featured`, seller, ordering; paginated lists
- [x] Services/selectors layering; atomic writes; image sync with primary flag
- [x] Django admin registrations; `manage.py check` clean; schema/docs 200
- [x] 36 new tests (58 total) passing
- [x] Demo catalog seeded in dev (Electronics > Audio, Acme, headphones)
- [x] Reviewed and approved by owner → Phase 3 unblocked

## Phase 3 checklist

- [x] `sellers` app registered; `SellerProfile` (store name/slug, contact, logo,
      description, status, approved_at) with migration
- [x] One store per seller account; profiles auto-created (approved) for seller users
      via signal, with a data migration backfilling existing sellers
- [x] Status workflow: `pending` → `approved` / `rejected`; approved → `suspended`
- [x] Customers apply via `POST /api/sellers/apply/`; role stays `customer` until an
      admin approves, which promotes the account to `seller`
- [x] Suspending or rejecting a store archives its active products
- [x] Public storefront reads (approved stores only); admins see every status
- [x] Seller self-service store read/update via `GET/PATCH /api/sellers/me/`
- [x] Admin management via `PATCH /api/sellers/{slug}/manage/` (status + fields)
- [x] `IsApprovedSeller` / `IsAdminOrApprovedSeller` permissions
- [x] Product writes opened to approved sellers with strict ownership checks
      (sellers can only create/update/delete their own products)
- [x] Sellers can list their own drafts with `GET /api/products/?mine=true`
- [x] Seller portal UI: layout/nav, dashboard, store profile form, product CRUD
      (create/edit/delete, images by URL, category/brand selects)
- [x] Admin portal UI: sellers list, status filters, approve/suspend/reject
- [x] Backend tests: 14 new (72 total) covering onboarding, status effects,
      visibility, ownership and seller product CRUD
- [x] Live smoke test: seller created/updated/deleted a product; customer applied;
      admin sees both stores; both portals typecheck and build
- [x] Reviewed and approved by owner → Phase 4 unblocked

## Phase 4 checklist

- [x] `inventory` app registered; `Inventory` (one-to-one with `Product`) and
      append-only `StockMovement` ledger with migration
- [x] Stock fields: on-hand `quantity`, `reserved_quantity`, low-stock threshold,
      `track_inventory`, `allow_backorder`; DB check constraint prevents on-hand
      stock dropping below reservations unless backorders are allowed
- [x] Derived state: available units and `in_stock` / `low_stock` / `out_of_stock` /
      `backorder` status computed from stock settings
- [x] Inventory rows auto-created for every product via signal; data migration
      backfilled products that existed before the app
- [x] Services for stock updates, signed adjustments, reserve/release and movement
      recording; reserved stock is never set directly through the API
- [x] Admin + seller API (`GET /api/inventory/`, detail by product slug,
      `PATCH` stock settings, `POST /api/inventory/{slug}/adjust/`)
- [x] Reads allow admins and any seller (own products only); writes require an
      approved seller for their own products or an admin for any product
- [x] Filters: text search, `low_stock`, `out_of_stock`, `backorder`, seller
      (admin), ordering; product API now exposes `stock_status` and
      `available_quantity`
- [x] Seller portal inventory page: stock table, settings form, quick adjustments
- [x] Admin portal inventory page: all sellers, status filters, search, edit/adjust
- [x] Backend tests: 12 new (84 total) covering auto-creation, status computation,
      permissions/ownership, reservations, adjustments, filters and backorders
- [x] Live smoke test: admin patched/added stock via the API; seller saw only their
      inventory; customer received `403`; both portals typecheck and build
- [x] Reviewed and approved by owner → Phase 5 unblocked

## Phase 5 checklist

- [x] Storefront server API helpers use `API_INTERNAL_URL`; browser API calls use
      `NEXT_PUBLIC_API_BASE_URL`
- [x] Home page: hero, featured products (up to 8), category shortcuts, latest
      products, seller spotlight, value props, newsletter shell
- [x] Product listing: pagination, search, category/brand filters, price range,
      featured filter and ordering; responsive filter controls
- [x] Product detail: image gallery, pricing/discount, availability note, seller
      card/store link, metadata, description and related products
- [x] Seller directory and store detail pages built from real API data
- [x] Shared storefront header/footer, product cards, stock badges, money formatting,
      empty/error/loading/not-found states
- [x] Real images and product data only; no fabricated ratings or purchase counts
- [x] `next lint` clean; production `next build` passes
- [x] Live smoke: `/`, `/products`, filtered products, a product detail, `/sellers`
      and a store detail all return `200`

## Phase 6 checklist

- [x] New `cart` and `wishlist` apps registered and migrated
- [x] One cart per authenticated user; unique line per product; quantity capped at 99
- [x] Cart mutations are transactional and use row locks to serialize per-user changes
- [x] Adding or increasing a line reserves the delta through inventory services;
      reducing/removing releases only the units that line still holds
- [x] Clear-cart and remove release every held reservation; inactive products cannot
      be added
- [x] Cart API: `GET/DELETE /api/cart/`, `POST /api/cart/items/`,
      `PATCH/DELETE /api/cart/items/{item_id}/`; mutations return the full cart
- [x] Wishlist API: `GET/POST /api/wishlist/`,
      `DELETE /api/wishlist/{product_slug}/`; per-user and idempotent adds
- [x] Backend tests: 15 new (101 total) covering auth, stock reservation/release,
      oversell prevention, ownership, active-product checks and wishlist privacy
- [x] Storefront commerce provider: cart/wishlist loading, mutations, counts and
      products marked as saved; resets automatically on logout
- [x] Header cart/wishlist icons with live counts; product cards and detail actions
- [x] `/cart` page: quantity controls, remove/clear, per-line totals, stock badges,
      multi-currency subtotal lines, empty and signed-out states
- [x] `/wishlist` page: saved products, add-to-cart/remove actions, signed-out state
- [x] Login honours a safe `?next=/path` return target after signing in
- [x] `next lint` clean; production `next build` passes
- [x] Live smoke: authenticated cart add/clear, wishlist add/list/remove, and both
      new storefront pages return `200`
- [x] Reviewed and approved by owner → Phase 7 unblocked

## Phase 7 checklist

- [x] New `promotions` app registered and migrated
- [x] `Promotion` model: percentage/fixed discounts, `all`/`product`/`category`/
      `brand`/`seller` scopes, validity window, priority, active flag
- [x] DB constraints enforce positive values, percentage caps, date ordering and
      exactly one target for scoped promotions
- [x] `Coupon` model with uppercase unique code, currency, minimum order, optional
      maximum discount, validity window and active flag
- [x] Automatic promotions never stack; the best single matching promotion wins
      (amount, then priority, then id) and is calculated with `Decimal`
- [x] Coupons apply after automatic discounts, require a single-currency cart and
      validate active state, dates, currency, minimum order and maximum discount
- [x] Product API keeps `price` as the base price and adds `effective_price`,
      `discount_amount`, `discount_percent` and a promotion summary
- [x] Cart lines expose `unit_price`, `line_subtotal`, `discount_amount` and
      `line_total`; cart totals expose `subtotal`, `discount` and `total`
- [x] Cart coupon endpoints: `POST/DELETE /api/cart/coupon/`; coupons are cleared
      when the cart becomes empty
- [x] Admin-only CRUD for `/api/promotions/` (lookup by slug) and `/api/coupons/`,
      plus Django admin registrations
- [x] Storefront shows sale prices, struck-through original prices and promotion
      badges; the cart supports applying and removing coupon codes with messages
- [x] Admin portal promotions page: promotion/coupon tabs, stats, forms, target
      options and delete confirmations
- [x] Product/cart tests updated and 8 Phase 7 tests added; full backend suite:
      109 passing
- [x] Storefront `next lint` and production `next build` pass; admin portal
      typecheck and production build pass
- [x] Live smoke: admin promotion changed a product's effective price and was
      cleaned up; fixed coupon applied/removed on an authenticated cart
- [x] Reviewed and approved by owner → Phase 8 unblocked

## Phase 8 checklist

- [x] New `orders` app registered and migrated (`Order`, `OrderItem`)
- [x] Checkout converts the signed-in user's cart into an immutable order inside
      one transaction, snapshots product/seller/pricing data and clears the cart
- [x] Checkout revalidates active products, cart reservations and single-currency
      totals; stock is committed through the inventory services
- [x] Order numbers (`SS-YYYYMMDD-XXXXXX`), status workflow and DB constraints for
      non-negative money totals
- [x] Status transitions: `pending` → `confirmed`/`cancelled`, `confirmed` →
      `processing`/`cancelled`, `processing` → `shipped`/`cancelled`, `shipped` →
      `delivered`; `delivered` and `cancelled` are terminal
- [x] Cancellation restocks only the units a line actually committed, records the
      actor/reason, and is blocked for delivered orders
- [x] Customer API: `GET /api/orders/`, `GET /api/orders/{number}/`,
      `POST /api/orders/checkout/`, `POST /api/orders/{number}/cancel/`
- [x] Admin API: `GET /api/admin/orders/`, `GET /api/admin/orders/{number}/`,
      `POST /api/admin/orders/{number}/status/`
- [x] Seller API: `GET /api/seller/orders/`, `GET /api/seller/orders/{number}/`,
      `POST /api/seller/orders/{number}/status/`; sellers see only their own line
      items and cannot manage mixed-seller orders
- [x] Order list filters: `status`, `search`, `date_from`, `date_to`; paginated
- [x] Storefront: checkout form at `/checkout`, order history at `/orders` and order
      detail at `/orders/{number}`, plus cart checkout CTA and header Orders link
- [x] Admin portal: `/orders` list/detail with status filters, search, stats and
      status actions
- [x] Seller portal: `/orders` list/detail with seller-only items, revenue summary
      and status actions
- [x] Backend tests: 8 new (117 total) covering checkout snapshots, stock commit,
      auth/empty-cart/multi-currency errors, permissions, seller scoping, status
      transitions and list filters
- [x] Full backend suite: 117 passing; `manage.py check` clean
- [x] Storefront `next lint` and production `next build` pass; admin and seller
      portals typecheck and production build pass
- [x] Live smoke: customer checked out 1 unit, seller confirmed it, admin moved it to
      processing, customer cancelled it and stock returned to 30 units/30 available

## Phase 9 checklist

- [x] New `payments` app registered and migrated (`Payment`, `PaymentEvent`)
- [x] `Order` now carries `payment_status` (`unpaid`/`pending`/`paid`/`failed`/
      `refunded`) and `paid_at`
- [x] Provider abstraction with a signed sandbox gateway (`provider=sandbox`) that
      mirrors a real gateway's server-side intent + webhook flow
- [x] `Payment` stores server-priced amount/currency, provider identifiers, attempt
      status, checkout payload, failure details and lifecycle timestamps
- [x] `PaymentEvent` is an idempotent webhook ledger with a unique
      `(provider, event_id)` constraint
- [x] HMAC-SHA256 signatures are verified before any webhook state changes; invalid
      signatures return `401` and are not recorded
- [x] Webhooks validate payment reference, amount and currency before marking paid;
      mismatches are recorded as ignored events
- [x] Successful payment updates the order (`pending` -> `confirmed`,
      `payment_status=paid`, `paid_at`) inside a transaction
- [x] Zero-total orders are auto-paid without contacting a provider
- [x] Failed attempts allow a fresh payment attempt; open attempts are reused
- [x] Cancelling an order cancels its open payment attempts
- [x] Customer API: `GET/POST /api/payments/orders/{order_number}/`,
      `GET /api/payments/{reference}/`,
      `POST /api/payments/{reference}/sandbox/` (`success`/`failure`)
- [x] Provider webhook: `POST /api/payments/webhooks/{provider}/`
- [x] Admin API: `GET /api/admin/payments/`, `GET /api/admin/payments/{reference}/`
      with status/provider/search filters and ordering
- [x] Payment settings: `PAYMENT_PROVIDER`, `PAYMENT_WEBHOOK_SECRET`,
      `PAYMENT_WEBHOOK_HEADER`, `PAYMENT_SANDBOX_ENABLED` (disabled in production)
- [x] Storefront: payment page at `/orders/{number}/pay`, payment badges on order
      list/detail, retry after failure, and checkout now continues to payment
- [x] Admin portal: `/payments` list/detail with stats and filters; order views show
      payment status and paid time
- [x] Seller portal: order views show payment status and paid time
- [x] Backend tests: 9 new (126 total) covering ownership, idempotent intents,
      sandbox success/failure/retry, signatures, replay, amount mismatch, free
      orders, cancelled orders and admin reporting
- [x] Full backend suite: 126 passing; `manage.py check` clean; migrations applied
- [x] Storefront production build, admin portal build and seller portal build pass

## Known issues / notes

- MinIO image registry is unreachable in this environment; `minio` is behind the
  optional `storage` profile. Media storage is wired up in a later phase.
- Host `python` resolves to 3.8; all Python runs inside the 3.11 container.
- PowerShell execution policy blocks `npm.ps1`; use `cmd /c npm` on the host.
- Compose file lives at the repo root (deviation from the initial `infra/` plan).
- Phase 1 stores JWTs in browser `localStorage` (simple, but exposed to XSS).
  HttpOnly-cookie storage is a candidate hardening step for a later phase.
- Phase 2 stores product images as URLs (`image_url`), not uploads; the MinIO/S3
  media pipeline is wired up in a later phase.
- Deleting a category is blocked while it has subcategories or products; deleting a
  brand is allowed and clears `Product.brand` (SET_NULL).
- Sellers keep the `seller` role while suspended so they can still sign in, but
  `IsApprovedSeller` blocks all product writes until reinstated.
- The seller portal is seller-only now; admins use the admin portal.
- Demo data: `shopsphere-seller` is approved and owns the headphones product;
  `demo-customer-store` is a pending application for trying the admin approval flow.
- Inventory is created automatically with 0 units, so new products start
  `out_of_stock`. The demo headphones product currently has 30 units on hand.
- Storefront auth/account pages are functional but still use the simpler Phase 1
  form styling; a visual polish pass can follow later.
- `StockMovement` is an append-only audit ledger. Reserved stock changes through
  services (`reserve_stock` / `release_stock`); cart flows now drive reservations,
  and there is still no public endpoint to set reservations directly.
- Carts and wishlists require a signed-in user; guest carts are not implemented.
  Signed-in customers can check out a single-currency cart from `/checkout`.
- Cart lines hold inventory reservations until removed, cleared, or committed by
  checkout. A reservation-expiry job is deferred to background jobs.
- Orders are paid through a sandbox gateway (`provider=sandbox`); no live gateway
  credentials exist yet. Shipping charges and the delivery lifecycle arrive in
  Phase 10.
- Sandbox completion exposes `POST /api/payments/{reference}/sandbox/` so the
  storefront can exercise the same signed webhook path a real provider would use.
  This endpoint is disabled when `PAYMENT_SANDBOX_ENABLED` is off.
- Refunds and paid-order return flows are deferred to Phase 11. Cancelling an
  unpaid order cancels its open payment attempts; cancelling a paid order does not
  yet move money.
- Automatic promotions do not stack: each product receives the best single active
  promotion. `price` remains the base price; clients should display `effective_price`.
- Promotions and coupons are admin-managed only. Coupon codes are cart-level, accept
  one currency at a time and are not restricted per seller. Checkout snapshots the
  applied coupon code/amount and line prices onto the order so later catalog or
  promotion changes do not rewrite order history.
- Delivery tracking, live payment providers, refunds, shipping charges and automated
  cancellation restock reporting are deferred to later phases; cancellation already
  restocks committed units.

## Phase 11 checklist (started)

- [x] `returns` app: ReturnRequest model + migration + admin registration
- [x] Customer endpoints: list/create/detail/cancel return requests (/api/returns/)
- [x] Admin endpoints: list/detail/status (/api/admin/returns/)
- [x] Seller endpoints: list/detail/status for manageable orders (/api/seller/returns/)
- [x] Refund transition marks paid payment refunded and order/payment refunded
- [x] UI: customer return request on delivered paid order; admin/seller returns management pages
- [x] Apply migrations and run backend tests in project Docker env
- [x] End-to-end smoke test (request -> approve/receive -> refund)

## Phase 12 checklist (started)

- [x] `reviews` app: `Review` model (1/user/product, rating 1-5, verified-purchase flag) + migration/admin
- [x] Product review API: `GET/POST /api/products/{slug}/reviews/` (public read, auth create)
- [x] Review manage API: `PATCH/DELETE /api/reviews/{id}/`, `GET /api/my/reviews/`
- [x] Catalog products expose `rating_average` / `rating_count` (approved reviews only)
- [x] Storefront: product detail reviews list + submit form; ratings shown from real data
- [ ] Admin moderation UI / review reporting
- [ ] End-to-end smoke test (create review, verify summary on product list/detail)

## Phase 13 checklist (started)

- [x] `commissions` app: `CommissionRecord` + `Settlement` with statuses and constraints
- [x] Seller `commission_rate` (default 10%) on `SellerProfile` with migration
- [x] Commission records created from paid order lines (immutable line totals); refunds mark pending records refunded
- [x] Existing paid/refunded order lines backfilled with commission records via data migration
- [x] Admin/seller APIs: commission lists, seller summary, settlements; admin creates/pays settlements
- [x] UI: seller commissions/settlements pages; admin commissions/settlements with pay action
- [x] Commission rate config: product/category/seller/default precedence (admin-only); category/product commission fields + migrations
- [x] Admin portal: Categories/Brands CRUD + commission UI; product edit/approve/reject/delete UI
- [x] Migrations applied; `manage.py check` clean; targeted pytest suite passes
- [ ] End-to-end smoke test (payment -> commission -> settlement -> paid) and full regression suite

## Phase 14/Marketplace control note (product approval)

- [x] Product approval workflow for multi-vendor safety: statuses `draft/pending/active/rejected/archived`
- [x] Sellers cannot publish directly; they can save draft or submit for review
- [x] Seller edits to active products are moved back to `pending` (re-approval required); seller can archive/draft
- [x] Admin can approve (`active`), reject (`rejected`), edit, feature, set commission overrides, delete
- [x] Public/storefront catalog remains active-products only
- [x] Catalog tests updated and passing

## Phase 15 checklist (started)

- [x] Celery app/config (`config/celery.py`, settings, Redis broker/result backend)
- [x] `celery-worker` Docker Compose service
- [x] `notifications` app: `Notification` model/migration/admin/API
- [x] In-app notification endpoints: list, unread-count, read, read-all (`/api/notifications/*`)
- [x] Signal-driven notifications: order placed/status, payment status, return request/status, product review
- [x] Email delivery task (`send_notification_email_task`) via Celery; console email backend by default
- [x] Notification UI in storefront/seller/admin portals
- [ ] Reservation-expiry/scheduled cleanup jobs
- [ ] Real SMTP/provider config and delivery templates
- [ ] End-to-end smoke tests for async delivery


## Phase 16 checklist (completed)

- [x] Ranked relevance search (exact/name-prefix/name/brand/category/description) with stable order
- [x] `q` now also matches brand and category names
- [x] Public `GET /api/products/suggestions/?q=...` autocomplete endpoint (products/categories/brands)
- [x] Storefront header search autocomplete with product/category/brand suggestions (desktop + mobile)
- [x] Product filters expose "Relevance (search)" ordering
- [x] Product search tests (brand/category match + ranking + suggestions API)
- [ ] Search analytics / popular queries
- [ ] Dedicated search results page facets/count badges
- [ ] Full-text index (PostgreSQL tsvector / Elasticsearch) for large catalogs

## Phase 17 checklist (completed)

- [x] Analytics app with admin and seller overview APIs scoped by role
- [x] Period filter (`days=7|30|90`, 1�?"365 accepted) with zero-filled daily sales series
- [x] Revenue/order/unit KPIs by currency, order and payment status breakdowns
- [x] Top products for both portals and top sellers for admins
- [x] Commission, seller earnings, settlement, stock, return and review metrics
- [x] Admin analytics page at `/analytics` with revenue trend chart and ranked tables
- [x] Seller analytics page at `/analytics` with store revenue, earnings and product ranking
- [x] Analytics API tests for role checks, period filtering, aggregation and seller scoping
- [x] Idempotent `seed_analytics_data` management command for demo sales data
- [x] CSV/XLSX/PDF analytics exports (admin/seller scoped) with authenticated download UI
- [ ] Scheduled email digests
- [ ] Cohort/retention analytics and advanced funnel reporting
- [ ] Charting library with interactive tooltips and date-range picker

## Phase 18 checklist (completed)

- [x] DRF API throttling enabled (`anon`/`user`) with env-tunable rates
- [x] Security hardening in base/prod settings (secure cookies/HSTS/SSL redirect in prod, content-type nosniff, referrer policy, X-Frame-Options)
- [x] CORS locked to explicit origins in production; credentials allowed only for configured origins
- [x] JWT auth remains short-lived access tokens with refresh rotation/blacklist
- [x] Payment webhook signature verification + idempotent event handling (Phase 9) retained
- [x] Test settings disable throttling and use eager Celery/locmem email for deterministic tests
- [x] Backend automated tests via pytest (`docker compose exec backend pytest`)
- [ ] Full SAST/DAST pipeline and penetration test report

## Phase 19 checklist (completed)

- [x] Production compose file (`docker-compose.prod.yml`) with Postgres/Redis/backend/celery/nginx
- [x] Gunicorn-based backend runtime (`backend/Dockerfile.prod`, `backend/entrypoint.prod.sh`)
- [x] Nginx reverse proxy config (`deploy/nginx.conf`) for API/static/media and proxied frontends
- [x] Production env template (`deploy/env.prod.example`) and explicit secret/config separation
- [x] Health endpoint (`/api/health/`) used for container/service checks
- [x] Static collection in production entrypoint (`collectstatic`)
- [ ] CI/CD pipeline, managed TLS cert automation, and hosted infra provisioning

## Phase 20 checklist (completed)

- [x] Redis cache backend configured (`django.core.cache.backends.redis.RedisCache`) with env-tunable TTL
- [x] Analytics overview responses cached per role/scope/days window
- [x] Pagination retained on list endpoints that already define it (catalog/orders/payments/returns); global default avoided to preserve existing API shapes
- [x] Existing query optimizations retained (`select_related`/prefetch patterns in order/catalog/inventory flows)
- [x] Analytics export uses in-memory report generation (no temp files)
- [ ] Additional DB indexes migration, load/stress tests, CDN/media tuning, and query profiling dashboard
