# Changelog

All notable changes are documented here. Format loosely follows Keep a Changelog.

## [Unreleased]

### Added — Phase 0: Foundation and Environment Setup
- Monorepo layout: `backend/`, `frontend/{storefront,seller-portal,admin-portal}`, `docs/`.
- Django 5.2 LTS project (`config/`) with split settings (base/dev/prod) and
  environment-driven configuration via `django-environ`.
- Custom `accounts.User` model with `role` (customer/seller/admin) and initial migration.
- `apps.common` with `GET /api/health/` (checks PostgreSQL and Redis).
- DRF, drf-spectacular (Swagger at `/api/docs/`), django-filter, CORS configured.
- `docker-compose.yml` running PostgreSQL 16, Redis 7, Django, and three frontends
  (Next.js 15, Vite 6 ×2) with live reload.
- MinIO defined under an optional `storage` profile.
- Health-check landing pages in all three frontends calling the API.
- pytest smoke test for the health endpoint.
- Documentation skeleton and Phase 0 notes.
