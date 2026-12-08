# Security

## Phase 0 baseline

- Secrets come from environment variables (`backend/.env`, git-ignored). `.env`
  files are excluded from git; only `.env.example` is committed.
- Passwords use Django's hashing (PBKDF2 by default) — no plain text.
- Custom `User` model established before the first migration.
- CORS: development allows the three local origins; production will use an
  explicit allow-list only (`CORS_ALLOW_ALL_ORIGINS = False`).
- Production settings module enables HTTPS redirect, secure cookies, HSTS and
  proxy SSL header handling (finalized in Phase 19).
- No credentials or card data stored in the repo.

## Standing rules

- Authorization is enforced on the backend; frontend guards are UX only.
- Validate every request with serializers/validators.
- Never trust frontend-reported payment success — verify signatures server-side.
- Never store card details.
- Use `transaction.atomic` for orders, payments, inventory and settlements.

## Roadmap

JWT rotation/revocation (Phase 1), object-level permissions for sellers (Phase 3),
webhook signature verification and idempotency (Phase 9), rate limiting, audit
logs, file-upload validation and dependency scanning (Phase 18).
