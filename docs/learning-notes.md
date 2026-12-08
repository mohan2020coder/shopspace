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
