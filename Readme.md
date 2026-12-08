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
| MinIO console | http://localhost:9001 |

## Documents

See `docs/` for architecture, database design, setup, and phase progress.

## Project status

Phases 0–3 complete. Phase 4 (inventory management) is implemented and awaiting
review.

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

### Inventory management (Phase 4)

- Seller portal inventory page (http://localhost:5173/inventory): stock settings,
  low-stock threshold, quick adjustments and backorder/tracking flags per product.
- Admin portal inventory page (http://localhost:5174/inventory): every seller's
  stock with low/out-of-stock/backorder filters and search.
- API: `GET /api/inventory/`, `GET/PATCH /api/inventory/{product_slug}/`,
  `POST /api/inventory/{product_slug}/adjust/`. Stock rows are auto-created with
  products (0 units); product responses include `stock_status` and
  `available_quantity`. Reservations are service-driven and arrive with the cart and
  checkout phases.
