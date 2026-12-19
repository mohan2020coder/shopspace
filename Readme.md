# ShopSphere

Enterprise multi-vendor e-commerce marketplace, built phase by phase while learning.

## Stack

- **Backend:** Python 3.11, Django 5.2 LTS, Django REST Framework, PostgreSQL 16, Redis 7, Celery
- **Storefront:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS
- **Seller Portal:** React 19, TypeScript, Vite, Tailwind CSS
- **Admin Portal:** React 19, TypeScript, Vite, Tailwind CSS
- **Infra:** Docker, Docker Compose, MinIO (S3-compatible)

## Quick start (development, everything in Docker)

```powershell
docker compose up --build
```

Then open:

| App | URL |
|-----|-----|
| Django API / health | http://localhost:8000/api/health/ |
| API docs (Swagger) | http://localhost:8000/api/docs/ |
| Storefront | http://localhost:3000 |
| Seller portal | http://localhost:5173 |
| Admin portal | http://localhost:5174 |
| MinIO console (optional `storage` profile) | http://localhost:9001 |

## Documents

See `docs/` for architecture, database design, setup, and phase progress.

## Project status

Phases 0-20 complete (Phase 18-20 delivered as baseline hardening/deployment/perf; see checklists for remaining production follow-ups).

### Test accounts (development only)

| Role | Email | Password |
|------|-------|----------|
| Seller | `seller@shopsphere.test` | `Password123!` |
| Admin | `admin@shopsphere.test` | `Password123!` |
| Customer | `customer@shopsphere.test` | `Password123!` |

The customer owns the pending `demo-customer-store` application, useful for trying
the admin approve/reject flow. Customers can also self-register at
http://localhost:3000/register.

### Catalog API (Phase 2)

Public reads: `/api/categories/`, `/api/categories/tree/`, `/api/brands/`,
`/api/products/` (filterable/paginated). Admins can write to the same URLs; approved
sellers can create/update/delete only their own products. A demo catalog is seeded
in development; manage data in the Django admin at http://localhost:8000/admin/.

### Seller management (Phase 3)

- Seller portal (http://localhost:5173): dashboard, store profile editor and product
  CRUD for `seller@shopsphere.test`.
- API: `GET /api/sellers/`, `GET /api/sellers/{slug}/`, `POST /api/sellers/apply/`,
  `GET/PATCH /api/sellers/me/`, `PATCH /api/sellers/{slug}/manage/` (admin).
- Admin portal (http://localhost:5174/sellers): approve, suspend or reject stores.
- Approved sellers publish products with `POST /api/products/` (the seller is taken
  from the JWT); `GET /api/products/?mine=true` lists their own items including drafts.

### Customer storefront (Phase 5)

- Storefront: http://localhost:3000. Browse the home page, product listing with
  filters/search/ordering, product details, seller directory and store pages.
- All catalog content comes from the public API; images are real product/seller URLs.
- Storefront auth pages support signing in, registration, account edits, email
  verification and password reset.

### Shopping cart and wishlist (Phase 6)

- Sign in as `customer@shopsphere.test` / `Password123!`, then use **Add to cart**
  or the heart button on any product card or product detail page.
- Cart: http://localhost:3000/cart. Change quantities, remove lines, clear the cart
  and see per-currency subtotals. Items reserve stock while they are in the cart.
- Wishlist: http://localhost:3000/wishlist. Saved products can be moved to the cart
  or removed.
- API (auth required): `GET/DELETE /api/cart/`, `POST /api/cart/items/`,
  `PATCH/DELETE /api/cart/items/{item_id}/`,
  `GET/POST /api/wishlist/`, `DELETE /api/wishlist/{product_slug}/`.
- Checkout is available from the cart once the cart contains a single currency.

### Promotions and discounts (Phase 7)

- Storefront product cards/detail pages and cart show promotion-aware prices:
  `effective_price`, a struck-through base `price`, a promotion badge and line/cart
  discounts. The cart accepts coupon codes and can remove them.
- Admin portal: http://localhost:5174/promotions. Create automatic promotions
  (all store, product, category, brand or seller) and coupon codes, then edit,
  deactivate or delete them.
- API (admin JWT): `GET/POST /api/promotions/`,
  `GET/PATCH/DELETE /api/promotions/{slug}/`, `GET/POST /api/coupons/`,
  `GET/PATCH/DELETE /api/coupons/{id}/`.
- Cart coupon API (auth required): `POST/DELETE /api/cart/coupon/`. Automatic
  promotions do not stack; coupons apply after automatic discounts and require one
  cart currency.
- Product API keeps `price` as the base list price and adds `effective_price`,
  `discount_amount`, `discount_percent` and `promotion`.

### Checkout and orders (Phase 8)

- Storefront checkout: http://localhost:3000/checkout. Sign in as
  `customer@shopsphere.test`, add a single-currency cart, enter shipping details and
  place the order. The cart's stock reservations become committed sales.
- Order history: http://localhost:3000/orders and
  http://localhost:3000/orders/{number}. Customers can view totals, snapshotted line
  items and cancel orders while they are `pending`, `confirmed` or `processing`.
- Seller portal: http://localhost:5173/orders. Sellers see only their line items,
  seller subtotal/discount/total, and can advance their own orders through
  `confirmed`, `processing`, `shipped` and `delivered`.
- Admin portal: http://localhost:5174/orders. Admins see every order, search/filter
  by status or date, and can apply any valid status transition.
- API (auth required): `GET /api/orders/`, `GET /api/orders/{number}/`,
  `POST /api/orders/checkout/`, `POST /api/orders/{number}/cancel/`; admin:
  `/api/admin/orders/...`; seller: `/api/seller/orders/...`.
- Order lines snapshot product name, SKU, seller, image, promotion and prices, so
  later catalog or promotion changes never rewrite history. Cancellation restocks
  committed units.

### Payments (Phase 9)

- Checkout now continues to `/orders/{number}/pay`. The page creates (or reuses) a
  server-priced payment attempt and shows the sandbox gateway.
- Sandbox mode moves no real money. "Pay now" and "Simulate declined payment"
  exercise the same signed, idempotent webhook path a live provider would use.
- A successful payment marks the order paid, stores `paid_at` and moves `pending`
  orders to `confirmed`. Failed attempts can be retried; cancelling an order
  cancels its open payment attempts.
- Storefront order list/detail show payment status. Admin portal adds
  http://localhost:5174/payments for payment reporting; admin and seller order
  views show payment status too.
- API: `POST/GET /api/payments/orders/{order_number}/`,
  `GET /api/payments/{reference}/`, `POST /api/payments/{reference}/sandbox/`;
  admin `/api/admin/payments/...`; provider webhook
  `/api/payments/webhooks/{provider}/` with an HMAC signature.
- Configure `PAYMENT_PROVIDER`, `PAYMENT_WEBHOOK_SECRET`,
  `PAYMENT_WEBHOOK_HEADER` and `PAYMENT_SANDBOX_ENABLED`; sandbox is forced off in
  production. Shipping charges arrive in Phase 10.

### Inventory management (Phase 4)

- Seller portal inventory page (http://localhost:5173/inventory): stock settings,
  low-stock threshold, quick adjustments and backorder/tracking flags per product.
- Admin portal inventory page (http://localhost:5174/inventory): every seller's
  stock with low/out-of-stock/backorder filters and search.
- API: `GET /api/inventory/`, `GET/PATCH /api/inventory/{product_slug}/`,
  `POST /api/inventory/{product_slug}/adjust/`. Stock rows are auto-created with
  products (0 units); product responses include `stock_status` and
  `available_quantity`. Cart items reserve stock through the inventory services;
  checkout commits those reservations as sales and cancellation restocks them.