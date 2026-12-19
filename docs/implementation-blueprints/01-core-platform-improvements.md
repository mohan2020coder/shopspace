# 01 — Core Platform Improvements (Implementation) — P0-P2

**Status:** Proposed | **Repo:** ShopSphere monolith | **No ML in Django**

## P0 — Baseline Safety & Delivery Foundation
### Objective
Make current system safely changeable (reproducible tests/builds, secret hygiene, CI baseline).

### What will be implemented
- CORE-0001: CI pipeline (lint/test/build/migration check).
- SEC-001: secret hygiene (`.env` handling, secret scan, rotation checklist).
- TEST-001: runnable backend test baseline in clean env.
- OPS-001: health/readiness checks and basic structured logging.

### How (steps)
1. Add `.github/workflows/ci.yml`: Python setup, install deps, `python manage.py check`, `pytest -q`, migration consistency (`makemigrations --check --dry-run`), frontend `npm ci && build/typecheck/lint`.
2. Add pre-commit/CI secret scan (gitleaks/trufflehog) and dependency scan (pip-audit/npm audit policy).
3. Confirm `.gitignore` covers `.env`, sqlite, media/static artifacts; document secret rotation.
4. Standardize env: `.env.example` only; remove reliance on committed local `.env` (keep local untracked).
5. Add `/api/ready/` (DB+Redis+Celery broker optional) separate from `/api/health/` liveness.
6. Add structured log config (request id, user id, order/payment refs) without secrets.

### Files likely affected
- Create: `.github/workflows/ci.yml`, `docs/security/secret-handling.md` (later), `backend/apps/common/views.py` readiness.
- Modify: `backend/config/urls.py`, `backend/config/settings/base.py`, `.gitignore`, `Readme.md`.

### DB/API/Infra
- DB: none. API: add `GET /api/ready/`. Infra: CI runners only.

### Tests / Acceptance
- CI green on PR; `pytest` passes; frontends build; `manage.py check` passes.
- `/api/health/` = liveness; `/api/ready/` fails when DB/Redis unavailable.
- No secrets in logs; secret scan passes.

### Rollback
Disable workflow/readiness endpoint via revert commit; no data migration.

---

## P1 — Auth, Permissions, Contracts, Idempotency
### Objective
Reduce security/correctness drift before feature expansion.

### What will be implemented
- SEC-004: centralized permission matrix.
- API-001: API versioning policy (`/api/v1` alias, keep `/api` compat).
- API-002: idempotency keys for checkout/payment-create.
- CORE-001: service boundaries/contracts documented and enforced.

### How
1. Create permission matrix doc + tests for every endpoint role (admin/seller/customer/anon).
2. Add DRF permission classes/composition helpers in `apps/common/permissions.py`; refactor views to use them.
3. Add `IdempotencyKey` model/table (scope=user+endpoint+key, request hash, response snapshot/status) for POST checkout/payment.
4. Wrap checkout/payment create: if key exists with same payload return stored response; if different payload 409.
5. Standardize error schema (`code`, `message`, `details`, `request_id`).
6. Add OpenAPI schema diff check in CI.

### Files likely affected
- Create: `backend/apps/common/permissions.py`, `backend/apps/common/idempotency.py`, `backend/apps/common/models.py` (or idempotency app), migrations, tests.
- Modify: `accounts/permissions.py`, `sellers/permissions.py`, order/payment/cart views/services, settings REST_FRAMEWORK exception handler.

### DB changes
- New table `common_idempotencykey` (unique key+scope+user, expires_at, response_json, status_code).

### Tests / Acceptance
- Permission regression tests pass.
- Replayed checkout with same key does not create duplicate order/payment.
- Conflicting payload with same key returns 409.
- API schema generated and versioned.

### Rollback
Feature-flag idempotency middleware; keep table additive; revert code.

---

## P2 — Cart/Inventory Correctness (Guest Cart + Reservation Expiry)
### Objective
Prevent stock leaks and support guest-to-user conversion.

### What will be implemented
- CORE-004: guest cart (session/cart token) + merge on login.
- CORE-005: reservation TTL + expiry worker.
- DB-001: inventory/cart query/index review.

### How
1. **Guest cart model:** add `cart_token` (UUID, indexed) nullable owner; allow anonymous cart with signed cookie/token header; keep authenticated cart behavior.
2. **Merge:** on login/register, transactional merge service: move items, sum quantities with cap, re-reserve deltas, keep newest coupon/shipping if valid.
3. **Reservation TTL:** add `reserved_until` on cart/cart item or reservation record; set on reserve/update.
4. **Expiry job:** Celery beat task `expire_cart_reservations` every N minutes; lock carts with expired reservations; release held stock via `inventory.services.release_stock`; mark reservation expired; emit audit/event.
5. **Concurrency tests:** parallel add/checkout/expiry race cases.
6. Add indexes for cart lookup/token and reservation expiry scans.

### Files likely affected
- Modify: `backend/apps/cart/models.py`, `services.py`, `views.py`, `selectors.py`, `serializers.py`; `inventory/services.py`; `config/settings/base.py` (beat schedule); `config/celery.py`.
- Create: cart migration(s), `backend/apps/cart/tasks.py`, tests `test_cart_guest.py`, `test_reservation_expiry.py`.
- Frontend: storefront cart/auth flows to pass cart token and merge after login.

### DB changes
- `cart_cart`: add `cart_token` UUID unique nullable, `last_activity_at`, `reservation_expires_at`.
- `cart_cartitem`: optional `reserved_until`/`reservation_id` (choose one; prefer cart-level + line reserved qty).
- Indexes on expiry fields.

### API changes
- Cart endpoints accept anonymous token; login/register response triggers merge; new internal/admin task status optional.

### Tests / Acceptance
- Guest can add/view/update cart; after login cart merged, no duplicate stock reservation.
- Expired cart releases reservations exactly once.
- Checkout cannot use expired reservation; returns clear error.
- Load test: no negative available stock, no leaked reserved qty.

### Rollback
Disable guest cart flag; stop beat schedule; run reconciliation command to release orphan reservations (command added in same phase).
