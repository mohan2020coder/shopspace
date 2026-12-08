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

Not implemented yet. JWT endpoints are added in Phase 1 with
`djangorestframework-simplejwt`.

## Conventions

- JSON request/response bodies.
- Validation errors use DRF's standard `400` field-error format.
- Access is controlled server-side; frontend route guards are convenience only.
