# Phase Progress

Status legend: ✅ done · 🟡 in progress · ⬜ pending

| Phase | Title | Status |
|------:|-------|:------:|
| 0 | Foundation and Environment Setup | ✅ |
| 1 | Authentication and Authorization | ✅ |
| 2 | Category, Brand and Product Management | 🟡 (awaiting review) |
| 3 | Seller Management | ⬜ |
| 4 | Inventory Management | ⬜ |
| 5 | Customer Storefront | ⬜ |
| 6 | Shopping Cart and Wishlist | ⬜ |
| 7 | Promotions and Discounts | ⬜ |
| 8 | Checkout and Order Management | ⬜ |
| 9 | Payment Gateway | ⬜ |
| 10 | Shipping and Delivery | ⬜ |
| 11 | Returns and Refunds | ⬜ |
| 12 | Reviews and Ratings | ⬜ |
| 13 | Marketplace Commission and Settlements | ⬜ |
| 14 | Admin Portal | ⬜ |
| 15 | Background Processing and Notifications | ⬜ |
| 16 | Advanced Search | ⬜ |
| 17 | Reporting and Analytics | ⬜ |
| 18 | Testing and Security | ⬜ |
| 19 | Production Deployment | ⬜ |
| 20 | Performance and Scalability | ⬜ |

## Phase 0 checklist

- [x] Environment inspected (Python 3.11, Docker 29, Compose v2, Node via container)
- [x] Monorepo scaffolded; docs created
- [x] Django project + split settings + env config
- [x] PostgreSQL 16 + Redis 7 running in Docker (healthy)
- [x] Custom User model + initial migration applied
- [x] `GET /api/health/` returns `200` (DB + Redis ok)
- [x] Swagger docs reachable at `/api/docs/`
- [x] Storefront (Next.js 15) builds and serves at :3000
- [x] Seller portal (Vite 6) serves at :5173
- [x] Admin portal (Vite 6) serves at :5174
- [x] CORS verified for all three origins
- [x] pytest health test passes
- [x] `manage.py check` clean
- [x] Reviewed and approved by owner → Phase 1 unblocked

## Phase 1 checklist

- [x] Email-based `User` (`USERNAME_FIELD = "email"`), no username
- [x] `Profile` model auto-created via signal; custom `UserManager`
- [x] JWT auth (simplejwt) with rotation + token blacklist on logout
- [x] Register / login / logout / profile (GET, PATCH) endpoints
- [x] Email verification (signed token, 3-day expiry) + resend
- [x] Password reset request + confirm
- [x] Role permissions (`customer`/`seller`/`admin`) with `IsEmailVerified`
- [x] Migration reset to the final email-login schema; DB rebuilt
- [x] Backend tests: 22 passing (health, auth, permissions)
- [x] Storefront auth: login, register, account, verify-email, forgot/reset password
- [x] Seller portal: login + role guard + dashboard (seller/admin)
- [x] Admin portal: login + role guard + dashboard (admin only)
- [x] Typecheck + production builds pass for all three frontends
- [x] Seeded `seller@shopsphere.test` / `admin@shopsphere.test` test accounts
- [x] Reviewed and approved by owner → Phase 2 unblocked

## Phase 2 checklist

- [x] `categories`, `brands`, `catalog` apps registered and migrated
- [x] Hierarchical `Category` (self-FK), tree endpoint, cycle-safe reparenting
- [x] `Brand` model with logo/description and active flag
- [x] `Product` (seller FK, category, brand, Decimal price, status) + `ProductImage`
- [x] Public read endpoints with active/status visibility; admins see drafts
- [x] Admin-only writes via JWT `IsAdminRole`; public reads `AllowAny`
- [x] Unique slugs (auto-suffixed); SKU unique per seller (service + DB constraint)
- [x] Price > 0 and compare-at >= price enforced (serializer + DB check)
- [x] Product filters: category (descendants), brand, `q`, price range,
      `featured`, seller, ordering; paginated lists
- [x] Services/selectors layering; atomic writes; image sync with primary flag
- [x] Django admin registrations; `manage.py check` clean; schema/docs 200
- [x] 36 new tests (58 total) passing
- [x] Demo catalog seeded in dev (Electronics > Audio, Acme, headphones)
- [ ] Reviewed and approved by owner → then Phase 3

## Known issues / notes

- MinIO image registry is unreachable in this environment; `minio` is behind the
  optional `storage` profile. Media storage is wired up in a later phase.
- Host `python` resolves to 3.8; all Python runs inside the 3.11 container.
- PowerShell execution policy blocks `npm.ps1`; use `cmd /c npm` on the host.
- Compose file lives at the repo root (deviation from the initial `infra/` plan).
- Phase 1 stores JWTs in browser `localStorage` (simple, but exposed to XSS).
  HttpOnly-cookie storage is a candidate hardening step for a later phase.
- Phase 2 stores product images as URLs (`image_url`), not uploads; the MinIO/S3
  media pipeline is wired up in a later phase.
- Deleting a category is blocked while it has subcategories or products; deleting a
  brand is allowed and clears `Product.brand` (SET_NULL).
