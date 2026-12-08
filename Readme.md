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

Phase 1 complete. Phase 2 (categories, brands, products) in progress and awaiting
review.

### Auth test accounts (Phase 1)

Seeded via Django shell for exercising the portals (development only):

| Role | Email | Password |
|------|-------|----------|
| Seller | `seller@shopsphere.test` | `Password123!` |
| Admin | `admin@shopsphere.test` | `Password123!` |

Customers self-register on the storefront at http://localhost:3000/register.

### Catalog API (Phase 2)

Public reads: `/api/categories/`, `/api/categories/tree/`, `/api/brands/`,
`/api/products/` (filterable/paginated). Writes require an admin JWT and are the
same URLs (`POST`/`PATCH`/`DELETE`). A small demo catalog is seeded in development;
manage data in the Django admin at http://localhost:8000/admin/.
