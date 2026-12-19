# Development Setup

## Prerequisites

- Docker Desktop (running) with Docker Compose v2
- Git
- (Optional, host only) Python 3.11 and Node.js 22 LTS — apps run in Docker, so not required.

## Start the whole stack

```powershell
docker compose up --build
```

First run builds images and `npm install`s the three frontends (a few minutes).
Subsequent runs are fast because `node_modules` are kept in named volumes.

| Service | URL |
|---------|-----|
| API health | http://localhost:8000/api/health/ |
| API docs | http://localhost:8000/api/docs/ |
| Storefront | http://localhost:3000 |
| Seller portal | http://localhost:5173 |
| Admin portal | http://localhost:5174 |

## Common commands

```powershell
# Status / logs
docker compose ps
docker compose logs -f backend
docker compose logs -f storefront

# Django management
docker compose exec backend python manage.py check
docker compose exec backend python manage.py makemigrations
docker compose exec backend python manage.py migrate
docker compose exec backend python manage.py createsuperuser

# Tests
docker compose exec backend pytest

# Shell
docker compose exec backend python manage.py shell
docker compose exec postgres psql -U shopsphere -d shopsphere

# Stop / reset
docker compose down
docker compose down -v          # also deletes DB + node_modules volumes
```

## Environment variables

Backend reads `backend/.env` (git-ignored; see `backend/.env.example`).
Frontends read `.env.local` (Next) / `.env.development` (Vite).

Payments (Phase 9):

```dotenv
PAYMENT_PROVIDER=sandbox
PAYMENT_WEBHOOK_SECRET=replace-with-a-long-random-webhook-secret
PAYMENT_WEBHOOK_HEADER=X-Payment-Signature
PAYMENT_SANDBOX_ENABLED=True
```

Use the sandbox flow locally. Production forces `PAYMENT_SANDBOX_ENABLED=False`
and requires `PAYMENT_WEBHOOK_SECRET`; no live provider is configured yet.

## Authentication (Phase 1)

- Customers register at http://localhost:3000/register.
- Seeded portal accounts (development only):
  - `seller@shopsphere.test` / `Password123!` → http://localhost:5173
  - `admin@shopsphere.test` / `Password123!` → http://localhost:5174
- Verification and password-reset emails use the console backend: open the
  storefront link printed in `docker compose logs backend`.
- After changing a frontend `package.json`, restart that container so the startup
  `npm install` runs: `docker compose restart storefront seller-portal admin-portal`.

## Catalog (Phase 2)

- Public catalog: http://localhost:8000/api/products/ (also `/api/categories/`,
  `/api/categories/tree/`, `/api/brands/`).
- Writes require an admin JWT and use the same URLs; manage via the Django admin at
  http://localhost:8000/admin/ (`admin@shopsphere.test` is staff).
- For Phase 16 search testing, run `docker compose exec backend python manage.py seed_search_data`. It is idempotent and adds 20 demo products across multiple categories/brands plus a `search-demo@shopsphere.test` approved seller.
- For Phase 17 analytics testing, run `docker compose exec backend python manage.py seed_analytics_data`. It is idempotent, depends on the search demo catalog, and adds 14 demo orders with commissions and settlements spread over the last two weeks.
- A demo catalog is seeded in development: Electronics > Audio, brand Acme, and a
  featured headphone product. Reset with `docker compose down -v` (destroys data).

## Seller management (Phase 3)

- Seller portal: http://localhost:5173 (`seller@shopsphere.test` / `Password123!`).
  Dashboard, store profile and product CRUD (create/edit/delete, image URLs).
- Admin portal: http://localhost:5174/sellers (`admin@shopsphere.test`) to approve,
  suspend or reject stores.
- Demo data: the seller's store is `shopsphere-seller` (approved) and owns the
  headphones product; `demo-customer-store` is a pending application owned by
  `customer@shopsphere.test` (`Password123!`) for exercising the review flow.
- Customer application API: `POST /api/sellers/apply/` with `{ "store_name": "…" }`.
  The account keeps the `customer` role until an admin approves it.
- Seller product writes use the same `/api/products/` URLs; the seller is taken
  from the JWT. `GET /api/products/?mine=true` lists the caller's own products,
  including drafts.
- Suspending or rejecting a store archives its active products. Reinstating does not
  un-archive them; set the product status back to `active` when appropriate.

## Inventory (Phase 4)

- Seller portal: http://localhost:5173/inventory (seller accounts). Stock table plus
  a settings form (on-hand stock, low-stock threshold, track/backorder flags) and a
  quick signed adjustment with a reason.
- Admin portal: http://localhost:5174/inventory (admin accounts). Same tools across
  every seller, with status filter chips and search by product, SKU or seller.
- API: `GET /api/inventory/`, `GET/PATCH /api/inventory/{product_slug}/`,
  `POST /api/inventory/{product_slug}/adjust/`. Inventory rows are created
  automatically with products and start at 0 units (`out_of_stock`).
- Demo stock: the headphones product was set to 30 units in development. Reservations
  are service-driven (`reserve_stock` / `release_stock`), now used by cart items and
  later by orders; no endpoint accepts `reserved_quantity`.
- Useful admin filters: `?low_stock=true`, `?out_of_stock=true`, `?backorder=true`,
  `?q=acme`, `?seller=<user id>`.

## Customer storefront (Phase 5)

- Browse http://localhost:3000: home, products with filters/search/ordering,
  product detail, seller directory and store pages.
- Server components call the API through `API_INTERNAL_URL` (`http://backend:8000`
  in Compose); browser calls use `NEXT_PUBLIC_API_BASE_URL`
  (`http://localhost:8000`).
- Storefront auth pages support login, registration, account updates, email
  verification and password reset.

## Cart and wishlist (Phase 6)

- Sign in to the storefront, then add products from cards or the product detail page.
- Cart: http://localhost:3000/cart. Quantity changes, removals and clearing release
  the corresponding inventory reservations. A single-currency cart shows a Checkout
  button; mixed-currency carts must be reduced to one currency first.
- Wishlist: http://localhost:3000/wishlist. Adds are idempotent and scoped to the
  signed-in user.
- API (auth required): `GET/DELETE /api/cart/`, `POST /api/cart/items/`,
  `PATCH/DELETE /api/cart/items/{item_id}/`, `GET/POST /api/wishlist/`,
  `DELETE /api/wishlist/{product_slug}/`.
- Test account: `customer@shopsphere.test` / `Password123!`.
- Quick API check: log in, `POST /api/cart/items/` with
  `{ "product": "<slug>", "quantity": 2 }`, then `GET /api/inventory/<slug>/` as
  the seller/admin to see `reserved_quantity` increase.

## Promotions and coupons (Phase 7)

- Admin portal: http://localhost:5174/promotions (`admin@shopsphere.test` /
  `Password123!`). The Promotions page has tabs for automatic promotions and coupon
  codes, with create/edit/delete forms and live stats.
- Storefront: product cards and detail pages show promotion-aware sale prices
  (`effective_price`), struck-through original prices and a promotion badge. The
  cart at http://localhost:3000/cart accepts coupon codes and shows the resulting
  discount/total.
- Admin API (admin JWT): `GET/POST /api/promotions/`,
  `GET/PATCH/DELETE /api/promotions/{slug}/`, `GET/POST /api/coupons/`,
  `GET/PATCH/DELETE /api/coupons/{id}/`.
- Cart coupon API (auth required): `POST /api/cart/coupon/` with
  `{ "code": "SAVE10" }` and `DELETE /api/cart/coupon/`.
- Automatic promotions do not stack; the best matching promotion wins. Coupons are
  applied after automatic discounts and require a single cart currency.
- Quick check: create a percentage promotion for the headphones product in the admin
  portal, reload the storefront product page to see the sale price, then create a
  fixed coupon and apply it as `customer@shopsphere.test` in the cart.

## Checkout and orders (Phase 8)

- Storefront checkout: http://localhost:3000/checkout (`customer@shopsphere.test` /
  `Password123!`). Add an in-stock product to the cart, open the cart, click
  Checkout, fill shipping details and place the order. The cart's reservations are
  committed as sales and the cart is emptied.
- Order history: http://localhost:3000/orders and
  http://localhost:3000/orders/{number}. Cancel is available while the order is
  pending, confirmed or processing; cancellation restocks committed units.
- Seller portal: http://localhost:5173/orders (`seller@shopsphere.test`). The seller
  sees only their lines and seller totals, and can advance orders they solely own.
- Admin portal: http://localhost:5174/orders (`admin@shopsphere.test`). Admins see all
  orders, filter/search, inspect items and apply any valid status transition.
- API (auth required): `GET /api/orders/`, `GET /api/orders/{number}/`,
  `POST /api/orders/checkout/`, `POST /api/orders/{number}/cancel/`. Admin endpoints:
  `/api/admin/orders/`; seller endpoints: `/api/seller/orders/`; status changes are
  `POST .../{number}/status/` with `{ "status": "confirmed" }`.
- Quick check: place an order, confirm it in the seller portal, move it to processing
  in the admin portal, then cancel it in the storefront and verify the product's
  `available_quantity` returns to its previous value.

## Optional MinIO (media, later phases)

The MinIO image registry may be unreachable on some networks, so it is behind a
profile and not started by default:

```powershell
docker compose --profile storage up -d minio
# console: http://localhost:9001  (minioadmin / minioadmin)
```

## Troubleshooting

- **`npm.ps1 cannot be loaded`** — PowerShell execution policy blocks npm.
  Use `cmd /c npm ...` / `cmd /c npx ...`, or (optionally) run
  `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.
- **Host `python` is 3.8** — irrelevant for Docker runs. If you ever run Django
  on the host, use `py -3.11`.
- **`minio` pull denied** — registry blocked; leave it disabled until media work.
- **Port already in use** — stop the conflicting process or change the host port
  mapping in `docker-compose.yml`.
