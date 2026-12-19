# Document 0.1 - Current System Inventory (Phase 0)

**Status:** Draft (Phase 0)  
**Date:** 2026-12-19  
**Scope:** Evidence-based inventory of the existing ShopSphere repository. No code was modified.

## Evidence Sources (inspected)
- Repo/docs: `Readme.md`, `docs/phase-progress.md`, `docs/architecture.md`, `docs/database-design.md`, `docs/deployment-guide.md`, `docs/development-setup.md`, `docker-compose.yml`, `docker-compose.prod.yml`, `deploy/nginx.conf`, `deploy/env.prod.example`, `backend/.env.example`.
- Backend: `backend/config/settings/{base,dev,prod,test}.py`, `backend/config/urls.py`, `backend/config/celery.py`, `backend/requirements/*.txt`, `backend/pytest.ini`, `backend/apps/conftest.py`, all app `models.py/urls.py/views.py` (and key services/selectors/permissions/signals/tasks/providers).
- Frontend: `frontend/storefront/package.json` + `src/app` routes + `src/lib/api.ts`; `frontend/seller-portal/package.json` + routes; `frontend/admin-portal/package.json` + routes.
- Tests present: 1 test module per domain app under `backend/apps/*/tests/` (18 domain apps + common) plus `test_health.py`; pytest configured (`backend/pytest.ini`). Tests were **not executed** in this audit session (environment not run).

## 1. Actual Technology Stack (verified)

| Layer | Technology | Evidence |
|---|---|---|
| Language/runtime | Python 3.11 (Docker images), Django 5.2.* | `backend/Dockerfile.prod`, `backend/requirements/base.txt` |
| API | Django REST Framework 3.16.*, SimpleJWT 5.5.*, drf-spectacular 0.28.*, django-filter 24.3 | `backend/requirements/base.txt`, `backend/config/settings/base.py` |
| DB | PostgreSQL 16 (`psycopg[binary]`) | `docker-compose.yml`, `requirements/base.txt`, `DATABASE_URL` |
| Cache/broker | Redis 7 (django RedisCache + Celery broker/result) | `docker-compose.yml`, `settings/base.py` (`CACHES`, `CELERY_*`) |
| Async jobs | Celery 5.4.* worker; eager mode configurable | `requirements/base.txt`, `config/celery.py`, `settings/base.py` |
| Auth | Custom email `User` (`accounts.User`), JWT access/refresh + blacklist rotation | `apps/accounts/models.py`, `settings/base.py` (`SIMPLE_JWT`) |
| Frontend - Storefront | Next.js 15.1.6, React 19, TS, Tailwind, RHF/Zod | `frontend/storefront/package.json`, `src/app/*` |
| Frontend - Seller portal | React 19, Vite 6, TS, Tailwind, TanStack Query, RHF/Zod | `frontend/seller-portal/package.json` |
| Frontend - Admin portal | React 19, Vite 6, TS, Tailwind, TanStack Query, RHF/Zod | `frontend/admin-portal/package.json` |
| Infra (dev) | Docker Compose: postgres, redis, backend, celery-worker, storefront, seller-portal, admin-portal; optional minio profile | `docker-compose.yml` |
| Infra (prod) | Docker Compose: postgres, redis, backend(gunicorn), celery-worker, nginx; static/media volumes | `docker-compose.prod.yml`, `deploy/nginx.conf`, `backend/entrypoint.prod.sh` |
| Docs | drf-spectacular Swagger at `/api/docs/`, schema at `/api/schema/` | `config/urls.py` |

## 2. Application Structure

```text
backend/
  config/ (settings base/dev/prod/test, urls, celery, wsgi/asgi)
  apps/
    accounts/ categories/ brands/ catalog/ sellers/ inventory/
    cart/ wishlist/ promotions/ orders/ payments/ shipping/
    returns/ reviews/ commissions/ notifications/ analytics/ common/
frontend/
  storefront/ (Next.js App Router)
  seller-portal/ (Vite SPA)
  admin-portal/ (Vite SPA)
deploy/ (nginx.conf, env.prod.example)
docs/ (existing project docs)
```

**Pattern (verified):** modular monolith. Apps follow `models/serializers/views/urls/services/selectors` (plus `permissions/signals/tasks/providers` where needed). Views are generally thin; business mutations in services (`cart/services.py`, `orders/services.py`, `payments/services.py`, `inventory/services.py`); read filtering in selectors.

## 3. Major Modules (actual)

| Module | Responsibility (verified) | Key files |
|---|---|---|
| common | Health check (DB+Redis), pagination, role helper, slug util | `apps/common/views.py`, `pagination.py`, `roles.py` |
| accounts | Email user, profile, JWT login/register/logout/refresh, email verify, password reset, profile API | `apps/accounts/*` |
| categories/brands | Taxonomy CRUD/read; category hierarchy (`parent` self-FK) | `apps/categories/models.py`, `brands/models.py` |
| catalog | Product/ProductImage, public browse + seller/admin write, search/filter/suggestions | `apps/catalog/*` |
| sellers | SellerProfile lifecycle (apply/approve/suspend/reject), seller-scoped permissions | `apps/sellers/*` |
| inventory | Per-product stock/reservation/ledger (`Inventory`, `StockMovement`) | `apps/inventory/*` |
| cart | Authenticated cart, item qty/reserved qty, coupon/shipping selection, pricing | `apps/cart/*` |
| wishlist | User wishlist items | `apps/wishlist/*` |
| promotions | Promotions + coupons + pricing helpers | `apps/promotions/*` |
| orders | Checkout (cart->order snapshot), order status transitions, cancellation/restock | `apps/orders/*` |
| payments | Payment attempts, sandbox provider, signed webhook idempotency, order payment sync | `apps/payments/*` |
| shipping | Shipping methods, quotes, shipment tracking/events | `apps/shipping/*` |
| returns | Return requests and status workflow | `apps/returns/*` |
| reviews | Product reviews/ratings | `apps/reviews/*` |
| commissions | Commission records + settlements/summaries | `apps/commissions/*` |
| notifications | In-app notifications + email task; signals on order/payment/return/review/product | `apps/notifications/*` |
| analytics | Admin/seller analytics endpoints + exports (CSV/XLSX/PDF) + cache | `apps/analytics/*` |

## 4. Database Tables / Relationships (verified from models)

| Model (table concept) | Key relationships | Notes |
|---|---|---|
| accounts.User | 1:1 Profile; 1:1 SellerProfile; 1:1 Cart; 1:N Product(seller); orders/reviews/etc. | Email as USERNAME_FIELD; roles customer/seller/admin |
| accounts.Profile | FK/1:1 User | Non-auth profile data |
| categories.Category | self-FK parent; 1:N Product; targeted by Promotion | Hierarchy, commission_rate optional |
| brands.Brand | 1:N Product; targeted by Promotion | Active flag |
| catalog.Product | FK seller(User), FK category, FK brand nullable; 1:N ProductImage; 1:1 Inventory; 1:N OrderItem/CartItem/WishlistItem/Review | Decimal price; status lifecycle; constraints on price/SKU |
| catalog.ProductImage | FK Product | ordered, primary flag |
| sellers.SellerProfile | 1:1 User | status pending/approved/suspended/rejected; commission_rate |
| inventory.Inventory | 1:1 Product | quantity/reserved/threshold/flags; check constraint |
| inventory.StockMovement | FK Product, FK created_by | Append-only ledger |
| cart.Cart | 1:1 User; FK coupon nullable; FK shipping_method nullable; 1:N CartItem | Authenticated user only |
| cart.CartItem | FK Cart, FK Product | qty + reserved_quantity; unique cart/product |
| wishlist.WishlistItem | FK User, FK Product | unique user/product |
| promotions.Promotion | optional target FKs (product/category/brand/seller) | scope+target constraints; active window |
| promotions.Coupon | applied to carts | code/currency/min/max/validity |
| orders.Order | FK User; 1:N OrderItem; 1:N Payment; 1:1 Shipment; 1:N ReturnRequest | Immutable totals/shipping snapshot; status/payment_status |
| orders.OrderItem | FK Order, FK Product nullable, FK seller nullable | Immutable line snapshot; stock_quantity committed |
| payments.Payment | FK Order; 1:N PaymentEvent | provider IDs/status/amount/currency; checkout payload |
| payments.PaymentEvent | FK Payment nullable | unique (provider,event_id) idempotency |
| shipping.ShippingMethod | referenced by Cart/Order snapshot fields | rate/threshold/ETA/currency |
| shipping.Shipment | 1:1 Order; 1:N ShipmentEvent | tracking/status/timestamps |
| shipping.ShipmentEvent | FK Shipment, FK created_by | tracking history |
| returns.ReturnRequest | FK Order, FK User | status workflow; unique open return/order constraint |
| reviews.Review | FK Product, FK User, OneToOne OrderItem nullable | unique per product/user; rating 1-5 |
| commissions.CommissionRecord | FK Order, OneToOne OrderItem, FK seller, FK Settlement nullable | gross/commission/earning snapshot |
| commissions.Settlement | FK seller; 1:N CommissionRecord | batch payout state |
| notifications.Notification | FK User | type/title/body/data/read state |

## 5. API Endpoint Inventory (verified)

**Base:** `/api/` (DRF routers + explicit paths). Auth: JWT Bearer for protected endpoints; role/ownership checks in permissions/views.

| Area | Endpoints (method summary) | Auth/Access |
|---|---|---|
| Health/Docs | `GET /api/health/`, `GET /api/schema/`, `GET /api/docs/` | Public |
| Auth | `POST /api/auth/register/`, `POST /api/auth/login/`, `POST /api/auth/token/refresh/`, `POST /api/auth/logout/`, `POST /api/auth/verify-email/`, `POST /api/auth/resend-verification/`, `POST /api/auth/password-reset/`, `POST /api/auth/password-reset/confirm/`, `GET/PATCH /api/auth/profile/` | Mixed (public + authenticated) |
| Categories/Brands | `/api/categories/` CRUD+list/retrieve, `/api/brands/` CRUD+list/retrieve (router) | Read public; writes admin-gated (per view/perm pattern) |
| Products | `/api/products/` list/retrieve/create/update/delete, `GET /api/products/suggestions/` | Read public; writes admin/approved seller; ownership enforced |
| Sellers | `/api/sellers/` (router: list/retrieve + actions like apply/me/manage as implemented) | Public read approved; auth for apply/me; admin manage |
| Inventory | `/api/inventory/` list/retrieve/update + adjust action (router) | Admin or approved seller (scoped) |
| Cart | `GET/DELETE /api/cart/`, `POST /api/cart/items/`, `PATCH/DELETE /api/cart/items/{id}/`, `POST/DELETE /api/cart/coupon/`, `POST /api/cart/shipping/` | Authenticated customer/user |
| Wishlist | `/api/wishlist/` router (list/create/delete) | Authenticated |
| Promotions/Coupons | `/api/promotions/`, `/api/coupons/` router CRUD | Admin |
| Orders | `/api/orders/` list/retrieve + `POST /api/orders/checkout/`, `POST /api/orders/{number}/cancel/`; `/api/admin/orders/` (+status/shipment actions); `/api/seller/orders/` (+status/shipment actions) | Customer/Admin/Seller scoped |
| Payments | `POST/GET /api/payments/orders/{order_number}/`, `GET /api/payments/{reference}/`, `POST /api/payments/{reference}/sandbox/`, `POST /api/payments/webhooks/{provider}/`, `/api/admin/payments/` router | Owner/admin; webhook signature-verified |
| Shipping | `/api/shipping/methods/` (public read) , `/api/admin/shipping/methods/` CRUD | Public/Admin |
| Returns | `/api/returns/`, `/api/admin/returns/`, `/api/seller/returns/` routers | Scoped |
| Reviews | `GET/POST /api/products/{slug}/reviews/`, `GET/PATCH/DELETE /api/reviews/{id}/`, `GET /api/my/reviews/` | Public read + authenticated writes (rules in service/view) |
| Commissions | `/api/seller/commissions/` + summary, `/api/seller/settlements/`, `/api/admin/commissions/` + summary, `/api/admin/settlements/` | Seller/Admin |
| Notifications | `GET /api/notifications/`, `GET /api/notifications/unread-count/`, `POST /api/notifications/read-all/`, `POST /api/notifications/{id}/read/` | Authenticated |
| Analytics | `GET /api/admin/analytics/`, `GET /api/admin/analytics/export/`, `GET /api/seller/analytics/`, `GET /api/seller/analytics/export/` | Admin/Seller |

*Note:* Router-registered viewsets also expose standard DRF actions per viewset configuration; confirm exact action names in Swagger (`/api/docs/`) during implementation planning.

## 6. Background Jobs / Async

| Job/Mechanism | Type | Evidence | Notes |
|---|---|---|---|
| Celery worker process | Worker | `docker-compose.yml` `celery-worker`; `config/celery.py` | Runs `celery -A config worker -l info` |
| `send_notification_email_task` | Celery task (autoretry) | `apps/notifications/tasks.py` | Sends Django `send_mail` |
| Notification creation | Django signals (`post_save`/`pre_save`) | `apps/notifications/signals.py` | Sync DB writes in request transaction context; email enqueued via task |
| Analytics cache | Redis cache (`cache.get/set`) | `apps/analytics/views.py`, `settings/base.py` | Not a job; cache TTL 300s default |
| Scheduled jobs (beat) | **Not found** | no celery beat service/schedule in compose/settings | **Observed gap** (no reservation expiry/periodic jobs) |

## 7. External Integrations (actual)

| Integration | Status | Evidence |
|---|---|---|
| PostgreSQL | Real, required | compose + settings |
| Redis | Real, required | cache + broker/result + health check |
| SMTP/email | Configurable; console backend default | `settings/base.py`, `.env.example` |
| Payment gateway | Sandbox provider only (signed webhook simulation) | `apps/payments/providers.py`, settings `PAYMENT_PROVIDER=sandbox` |
| Shipping carrier API | **Not integrated** (internal shipping methods/shipments only) | `apps/shipping/*` no provider adapter |
| Object storage (MinIO/S3) | Config present, not wired; MinIO optional profile | settings `MINIO_*`, compose `minio` profile |
| SMS/push | Not found | no providers |

## 8. Frontend Responsibilities

| App | Responsibilities (verified routes) | API usage |
|---|---|---|
| Storefront (Next.js) | Home/catalog/search/filter, product detail, sellers, cart, wishlist, checkout, orders/payment, auth/account/password/verify | `src/lib/api.ts` uses `NEXT_PUBLIC_API_BASE_URL`; server/client mix (Next app) |
| Seller portal (Vite) | Login/guard, dashboard, store profile, products, inventory, orders, returns, commissions, analytics | `src/lib/api.ts`, token store, protected routes |
| Admin portal (Vite) | Login/guard, dashboard, sellers, categories/brands/products, inventory, orders, payments, shipping/promotions, returns, commissions, analytics | `src/lib/api.ts`, protected routes |

## 9. Deployment Architecture (actual)

- **Dev:** `docker-compose.yml` runs DB/Redis/backend/celery + 3 frontend dev servers with bind mounts; backend runs `migrate` then `runserver`.
- **Prod:** `docker-compose.prod.yml` runs Postgres/Redis/backend(gunicorn via `entrypoint.prod.sh`)/celery-worker/nginx. Nginx proxies `/api/` and `/admin/` to backend; serves `/static/` and `/media/` volumes; returns 404 on `/`.
- **Prod env:** `deploy/env.prod.example` sets `DJANGO_SETTINGS_MODULE=config.settings.prod`, SSL/HSTS/CORS/email/payment/throttle/cache vars.
- **Missing/IaC:** No Kubernetes/Terraform/CI workflows; no frontend prod build services in prod compose (frontends deployed separately? unknown).

## 10. Observed Configuration Facts / Risks (inventory-level)
- `.env` file exists under `backend/` (contains secrets/config for dev) and is not tracked by inspection of `.gitignore` rules? (**Unknown/verify**: root `.gitignore` exists but was not fully reviewed; `.env` file presence is a risk). 
- Celery default settings module is `config.settings.dev` (`config/celery.py`) - prod compose must override env; verify.
- JWT stored client-side in token stores/local storage patterns (frontend) - standard SPA tradeoff; needs security review.
- Payments webhook endpoint is CSRF-exempt style APIView with signature verification (provider HMAC).

## 11. Unknowns / Needs Confirmation
- Whether tests currently pass in CI/local clean environment (not executed).
- Real production hosting topology for the 3 frontends.
- Whether `backend/.env` is ever committed or only local artifact.
- Whether DB indexes/migrations fully match query patterns at scale.
- Live payment/shipping provider integration requirements/timeline.
