# Phase Progress

Status legend: ✅ done · 🟡 in progress · ⬜ pending

| Phase | Title | Status |
|------:|-------|:------:|
| 0 | Foundation and Environment Setup | 🟡 (awaiting review) |
| 1 | Authentication and Authorization | ⬜ |
| 2 | Category, Brand and Product Management | ⬜ |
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
- [ ] Reviewed and approved by owner → then Phase 1

## Known issues / notes

- MinIO image registry is unreachable in this environment; `minio` is behind the
  optional `storage` profile. Media storage is wired up in a later phase.
- Host `python` resolves to 3.8; all Python runs inside the 3.11 container.
- PowerShell execution policy blocks `npm.ps1`; use `cmd /c npm` on the host.
- Compose file lives at the repo root (deviation from the initial `infra/` plan).
