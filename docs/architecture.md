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

Only `common` and `accounts` exist so far. As of Phase 1, `accounts` is fully
implemented: email login, roles, profiles, JWT and email/password flows. Other apps
are added in their own phases.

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
