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

### Added — Phase 1: Authentication and Authorization
- Email-based `User` model (`USERNAME_FIELD = "email"`, no username) with `role`,
  `is_email_verified`; `Profile` model auto-created via a `post_save` signal.
- Custom `UserManager` (`create_user` / `create_superuser`) keyed on email.
- JWT auth via `djangorestframework-simplejwt`: access (15 min) + refresh (7 days),
  rotation with blacklist; `token_blacklist` app enabled.
- Endpoints under `/api/auth/`: register, login, logout, token refresh, profile
  (GET/PATCH), verify-email, resend-verification, password-reset (request/confirm).
- Email verification with `django.core.signing` (3-day expiry) and password reset
  with `default_token_generator`; console email backend in development.
- Role permission classes (`IsCustomer`, `IsSeller`, `IsAdminRole`, `HasRole`,
  `IsEmailVerified`); superusers bypass role checks.
- Migration reset: old `accounts` migration removed, DB schema rebuilt, new
  `0001_initial` (User + Profile) applied.
- Backend tests: 22 passing (health, auth flows, permissions).
- Storefront: typed API client with auto token refresh, `AuthProvider`, site
  header, and pages for login, register, account, verify-email, forgot/reset
  password (React Hook Form + Zod).
- Seller portal: login, `AuthProvider`, `ProtectedRoute` (seller/admin), dashboard.
- Admin portal: login, `AuthProvider`, `ProtectedRoute` (admin only), dashboard.
- Fixed invalid `.eslintrc.json` in the storefront (was JavaScript in a `.json`
  file); `next lint` now clean.

### Fixed — Phase 1
- Storefront production build now lints without config errors.
