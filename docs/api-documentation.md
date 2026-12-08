# API Documentation

Base URL (development): `http://localhost:8000`

Interactive docs:
- Swagger UI: `http://localhost:8000/api/docs/`
- OpenAPI schema (JSON/YAML): `http://localhost:8000/api/schema/`

## Health

### GET /api/health/

Readiness probe for the API and its dependencies. Used by Docker/monitoring and
as a stack smoke test.

Response `200 OK` (healthy):

```json
{
  "status": "ok",
  "services": { "api": "ok", "database": "ok", "redis": "ok" }
}
```

Response `503 Service Unavailable` (degraded): same shape with
`"status": "degraded"` and the failing service showing `"error: ..."`.

## Authentication

Email is the login identifier (there is no username). Access tokens go in the
`Authorization: Bearer <access>` header. Access tokens live 15 minutes; refresh
tokens 7 days and are rotated (old refresh tokens are blacklisted).

### POST /api/auth/register/
Create a customer account. Returns tokens and the user; sends a verification email.

```json
{ "email": "a@b.com", "password": "Secret123!", "password_confirm": "Secret123!",
  "first_name": "Ada", "last_name": "Lovelace" }
```

`201` → `{ "access", "refresh", "user": { ..., "role": "customer", "is_email_verified": false } }`.
`400` on weak/mismatched password or duplicate email.

### POST /api/auth/login/
```json
{ "email": "a@b.com", "password": "Secret123!" }
```
`200` → `{ "access", "refresh", "user": { ... } }`. `401` on bad credentials.

### POST /api/auth/token/refresh/
```json
{ "refresh": "<token>" }
```
`200` → `{ "access", "refresh" }` (rotated). Blacklisted/invalid refresh → `401`.

### POST /api/auth/logout/
Auth required. Body `{ "refresh": "<token>" }`. Blacklists the refresh token.
`205 No Content`.

### GET /api/auth/profile/  ·  PATCH /api/auth/profile/
Auth required. Returns the current user with nested `profile`. `PATCH` accepts
`first_name`, `last_name`, and profile fields `full_name`, `phone`, `avatar_url`.

### POST /api/auth/verify-email/
```json
{ "token": "<signed token>" }
```
`200` → `{ "detail": "Email verified." }`; invalid/expired → `400`.

### POST /api/auth/resend-verification/
Auth required. Sends a fresh verification link to the current user's email.

### POST /api/auth/password-reset/
```json
{ "email": "a@b.com" }
```
Always `200` with a generic message (does not reveal whether the email exists).

### POST /api/auth/password-reset/confirm/
```json
{ "uid": "<uidb64>", "token": "<token>",
  "new_password": "NewSecret123!", "new_password_confirm": "NewSecret123!" }
```
`200` → `{ "detail": "Password has been reset." }`; invalid link → `400`.

## Conventions

- JSON request/response bodies.
- Validation errors use DRF's standard `400` field-error format.
- Access is controlled server-side; frontend route guards are convenience only.
