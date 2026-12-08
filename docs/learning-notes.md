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

## Phase 1 — Authentication and Authorization

### Email as the login identifier
We replaced `AbstractUser` with `AbstractBaseUser + PermissionsMixin` so
`USERNAME_FIELD = "email"` and there is no username. The custom `UserManager` must
implement `create_user`/`create_superuser` because Django's helpers assume a
`username`. Doing this **before** there is production data is why the migration was
reset now rather than later.

### `AbstractBaseUser` vs `AbstractUser`
`AbstractUser` ships username, first/last name, email and admin flags. We wanted to
own the identity fields, so we used `AbstractBaseUser` (just password + last_login)
plus `PermissionsMixin` (is_staff/is_superuser/groups/permissions) and declared our
own fields. `is_staff` still exists because the Django admin needs it.

### Access vs refresh tokens
The access token is short-lived and sent on every request; the refresh token is
long-lived and only used to mint new access tokens. With `ROTATE_REFRESH_TOKENS`
and `BLACKLIST_AFTER_ROTATION`, each refresh issues a new pair and invalidates the
old one — so a stolen refresh token stops working once the real client refreshes.
Logout explicitly blacklists the refresh token.

### Two kinds of email tokens
- Verification uses `django.core.signing` (`TimestampSigner`): the token embeds the
  user id and a timestamp, and we reject anything older than 3 days. No DB row.
- Password reset uses `default_token_generator`: the token is valid only while the
  user's password hash and `last_login` are unchanged, so resetting invalidates it.

### Services, not fat views
Registration, login, verification, reset and profile updates live in
`apps/accounts/services.py`. Views/serializers only validate and delegate. Business
errors raise DRF `ValidationError`, which serializes to the standard `400` shape.

### Why the frontend guard is not security
`ProtectedRoute` and the role checks in React only decide what to *render*. Anyone
can edit `localStorage` or call the API directly, so every authorization decision is
repeated on the backend via permission classes. The client guard is UX.

### Auto token refresh
`apiRequest` attaches the access token; on `401` it calls the refresh endpoint once
(shared across concurrent requests), stores the rotated pair, and retries. If refresh
fails, tokens are cleared and the user is treated as logged out.

### Migration reset lesson
Because Phase 0's `accounts.User` still had `username`, Phase 1's schema was
incompatible. With no real data, the clean fix was: delete the migration, drop and
recreate the schema, regenerate `0001_initial`, then re-apply all migrations
(including `token_blacklist`). In a live system this would be a multi-step data
migration instead.

### Exercise
- Call a protected endpoint with an expired access token and confirm the client
  refreshes transparently, then with a blacklisted refresh token and confirm logout.
- Add `IsAdminRole` to a dummy endpoint and verify a seller gets `403`.
