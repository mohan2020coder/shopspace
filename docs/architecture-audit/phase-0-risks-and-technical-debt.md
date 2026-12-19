# Document 0.4 - Current Risks and Technical Debt (Phase 0)

**Status:** Draft (Phase 0)  
**Date:** 2026-12-19  
**Basis:** Phase 0 inventory + verification evidence. Items are proposed for prioritization; no fixes implemented.

## Severity Scale
- **Critical:** security/data-loss/financial integrity risk; fix before production scale.
- **High:** likely production incident or major correctness/operability gap.
- **Medium:** important but bounded impact; schedule deliberately.
- **Low:** hygiene/maintainability.

## Risks and Technical Debt Register

| ID | Severity | Area | Evidence | Risk / Debt | Recommendation (summary) |
|---|---|---|---|---|---|
| SEC-001 | Critical | Secrets/config | `backend/.env` exists locally; prod example uses placeholders; root `.gitignore` present but not fully audited here | Secret leakage or accidental commit of real credentials/tokens | Confirm `.env` ignored; rotate any exposed secrets; add secret scanning pre-commit/CI. |
| SEC-002 | High | Payment webhooks | `payments/views.py` webhook endpoint + HMAC verify in provider; sandbox-only provider registered | Live gateway integration may introduce signature/replay/amount-mismatch bugs if adapter diverges | Keep idempotent event ledger; add provider contract tests and replay/mismatch cases before any live provider. |
| SEC-003 | High | Auth/session surface | JWT in frontend token stores; refresh blacklist implemented | Token theft/XSS impact; no MFA; session revocation limited to refresh blacklist | Document threat model; tighten CSP/headers; consider httpOnly cookie strategy for web; add MFA for admin/seller later. |
| SEC-004 | Medium | Access control consistency | Role checks spread across custom permissions/views (`IsAdminRole`, `IsApprovedSeller`, `user_is_admin`) | Permission drift across endpoints | Centralize authorization policy matrix and add permission regression tests per endpoint. |
| CORE-001 | High | Domain boundaries | Monolith apps directly import each other (cart/orders/payments/commissions/etc.) | Tight coupling makes future extraction/ML integration harder | Define module contracts/domain events; introduce service interfaces for cross-module calls. |
| CORE-002 | High | Checkout integrity | `orders/services.py` performs cart lock, validation, stock commit, order creation in one transaction | Correct but complex; future features (tax, shipping, multi-seller split) increase failure risk | Add explicit state machine tests, idempotency keys for checkout, and split-order design decision before expansion. |
| CORE-003 | High | Multi-vendor order model | Single `Order` contains items from multiple sellers; seller status updates restricted when mixed sellers (`orders/views.py`/selectors) | Operational friction for seller fulfillment, payouts, disputes, partial shipment/refund | Evaluate parent order + seller suborders model (ADR needed). |
| CORE-004 | Medium | Guest cart missing | Cart requires authenticated user (`cart/models.py`, views) | Conversion loss; guest-to-user merge complexity later | Design guest cart (session/token) with merge-on-login and reservation policy. |
| CORE-005 | Medium | Reservation expiry missing | No Celery beat/scheduled expiry task | Reserved stock can be held indefinitely by abandoned carts | Add reservation TTL + expiry job with audit trail and idempotent release. |
| DATA-001 | High | Event/audit foundation for ML | No domain event outbox; notifications use signals directly | Hard to build reliable ML data ingestion without dual-write/event loss strategy | Add transactional outbox/event schema (design first). |
| DATA-002 | Medium | Search/search analytics | Catalog search uses DB `icontains` and rank annotations; no search events | Limited relevance and no data for search improvement/ML | Capture search/performance events; evaluate Postgres FTS first, then external search if needed. |
| DB-001 | Medium | Index/query review not evidenced | Some indexes exist; no profiling/load test artifacts | N+1/slow queries may appear at scale | Run query profiling and index review on top endpoints (catalog, orders, analytics). |
| DB-002 | Medium | Analytics queries | `analytics/selectors.py` aggregates across orders/items/commissions | Heavy dashboards can stress primary OLTP DB | Add query budgets, caching/materialized summaries, and read-model plan for growth. |
| OPS-001 | High | CI/CD missing | No `.github/workflows` or CI config | Regressions/security issues can reach main unnoticed | Add CI: lint, tests, migrations check, build, dependency/secret scans. |
| OPS-002 | High | Observability missing | Basic logging only (`settings/base.py`), no metrics/traces/alerts | Slow incident detection/diagnosis | Define structured logs, health/readiness, Sentry/APM/metrics, alert thresholds. |
| OPS-003 | Medium | Prod deployment incomplete | Prod compose has backend+nginx+db+redis+worker only; no frontend services/IaC | Environment drift and manual provisioning risk | Document full deployment topology; add IaC and environment promotion flow. |
| OPS-004 | Medium | Celery operational limits | Celery worker exists; no beat, no dead-letter strategy documented, retries only on email task | Missed scheduled work; limited failure handling | Add beat for scheduled jobs, task idempotency/retry policies, monitoring. |
| OPS-005 | Medium | Local artifact risk | `backend/.env` and sqlite files may exist locally (`db.sqlite3` seen earlier) | Confusion between dev/prod data sources; accidental use of wrong DB | Standardize env templates; ensure local artifacts ignored and documented. |
| API-001 | Medium | API contract governance | No versioning beyond `/api/`; router defaults | Breaking frontend/mobile/ML consumers later | Adopt `/api/v1` policy for future changes + schema diff checks. |
| API-002 | Low | Error/idempotency consistency | Some flows idempotent (payments), others not explicitly | Duplicate checkout/payment side effects under retries/network failures | Define idempotency-key strategy for checkout and mutation endpoints. |
| TEST-001 | Medium | Test confidence gap | Tests exist per app but not executed in this audit; no coverage report | Unknown real pass rate/regressions | Run full suite in CI; publish coverage; add integration tests for checkout/payment/cancel/refund races. |
| TEST-002 | Medium | Security testing gap | No SAST/DAST/pentest artifacts | Vulnerabilities may remain undetected | Add dependency scan, SAST, DAST baseline, and pentest checklist before production. |
| PERF-001 | Medium | Performance validation missing | No load/stress/profile evidence | Capacity limits unknown | Define SLOs and run load tests for browse/cart/checkout/order history/admin analytics. |
| ML-001 | High (strategic) | ML readiness | No event tracking/feature store/model services; monolith has no ML boundary | Ad-hoc ML embedding would create coupling and data-quality issues | Implement independent ML platform per separate architecture phases (no Django ML apps). |

## Prioritized Focus (Phase 0 recommendation)
1. **Safety/Integrity:** SEC-001, SEC-002, CORE-002, OPS-001, TEST-001.
2. **Operational readiness:** OPS-002/003/004, TEST-002, PERF-001.
3. **Marketplace maturity:** CORE-003, CORE-004, CORE-005, API-001.
4. **ML foundation (independent):** DATA-001, DATA-002, ML-001.

## Open Questions for Owner
- Is production currently live, or only local/staging Docker?
- Which real payment provider is planned (Razorpay/Stripe/etc.) and target markets/currencies?
- Are guest checkout/cart required for MVP?
- Is multi-seller cart checkout intended to remain a single order or split into seller suborders?
- What are target SLOs (p95 latency, availability, order volume/day)?
- Is there a compliance requirement (PCI scope minimization, GDPR-like deletion/export, India GST invoices)?
