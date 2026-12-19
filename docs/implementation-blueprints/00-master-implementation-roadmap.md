# Master Implementation Roadmap (All Phases) — Implementation Docs Only

**Status:** Proposed (documentation only; no code changes)  
**Date:** 2026-12-19  
**Scope:** Implementation plan for improving existing ShopSphere core and building an **independent ML platform** (separate repo/service, not inside Django).  
**Inputs:** Phase 0 discovery docs in `docs/architecture-audit/` and `docs/diagrams/`.

## Guardrails (apply to every phase)
- No ML training/inference inside Django monolith. Django emits/serves business data only.
- Core marketplace (browse/cart/checkout/payment/order) must work when ML is unavailable.
- Each phase is independently reviewable, testable, and rollbackable.
- No unrelated features bundled. DB changes are additive/migrated safely; APIs versioned when breaking.
- Every phase requires: tests, security check, observability hooks, docs update, owner approval before next phase.

## Phase Map (what will be implemented)

| Impl. Phase | What will be implemented | How (high level) | Repo | Depends on |
|---|---|---|---|---|
| P0 | Baseline fixes for safe delivery | CI, env/secret hygiene, test run baseline, migration checks | ShopSphere | None |
| P1 | Core platform hardening | Auth/permission policy tests, idempotency keys, error contract, audit logging | ShopSphere | P0 |
| P2 | Cart/inventory correctness | Guest cart design+impl, reservation TTL + expiry job (Celery beat), stock race tests | ShopSphere | P1 |
| P3 | Order/marketplace model upgrade | Parent order + seller suborders, per-seller fulfillment state, compatible APIs | ShopSphere | P2 |
| P4 | Payments/shipping/returns maturity | Real payment provider adapter, webhook hardening, refund flow, shipment provider interface | ShopSphere | P3 |
| P5 | Search/analytics improvements | Postgres FTS + search events, admin/seller KPI corrections, cohort/retention base | ShopSphere | P1 |
| P6 | Eventing foundation (for ML) | Transactional outbox, domain events, idempotent publisher, event schemas | ShopSphere | P1 |
| P7 | ML platform foundation (independent) | New `shopsphere-ml` repo: FastAPI, Postgres, Redis, object storage, worker, Docker, CI | shopsphere-ml | P6 contracts |
| P8 | Data ingestion + feature pipeline | Event consumer, validation/DLQ, raw/curated storage, feature build jobs | shopsphere-ml | P7 |
| P9 | First ML feature: recommendations | Popular/trending + similar products (content-based) APIs with fallback/caching | shopsphere-ml + ShopSphere integration | P8 |
| P10 | Search intelligence | Re-ranking/synonyms/semantic (pgvector) behind feature flag; fallback to FTS | shopsphere-ml + ShopSphere | P8/P9 |
| P11 | Forecasting + seller insights | Demand forecasting batch jobs, stockout/replenishment signals | shopsphere-ml | P8 |
| P12 | Fraud/risk + review intelligence | Rule+model risk scoring, review sentiment/spam pipeline (async) | shopsphere-ml | P8 |
| P13 | MLOps/observability/security hardening | Model registry, monitoring/drift, alerts, backups, SLOs, secrets rotation | both | P7+ |

## Global Implementation Sequence
1. Stabilize core (P0-P2) -> 2. Fix marketplace domain model (P3) -> 3. Real payment/shipping/returns (P4) -> 4. Search/analytics (P5) -> 5. Event outbox (P6) -> 6. Independent ML foundation (P7-P8) -> 7. ML features incrementally (P9-P12) -> 8. Harden ops (P13).

## Cross-Cutting Definition of Done (every phase)
- **Code/Design:** ADR approved; backward-compatible where possible; feature flag for risky behavior.
- **DB:** migration forward + rollback tested; constraints/indexes reviewed; no destructive change without backfill plan.
- **API:** schema updated (OpenAPI), contract tests, idempotency/error codes documented.
- **Tests:** unit + integration + permission tests; critical flows (checkout/payment/cancel) covered.
- **Security:** secrets not logged; authz checked; input validated; dependency scan clean or waived.
- **Ops:** logs/metrics/health checks; runbook; rollback steps; dashboards/alerts updated.
- **Docs:** phase doc updated, status tracker updated.

## ID Conventions
- CORE-### core marketplace, DB-### database, API-### contracts, SEC-### security, OPS-### DevOps, DATA-### events/data, ML-### ML platform/features.

## Detailed phase docs
- `01-core-platform-improvements.md` (P0-P2)
- `02-marketplace-orders-payments-shipping.md` (P3-P4)
- `03-search-analytics-events.md` (P5-P6)
- `04-ml-platform-foundation-and-data.md` (P7-P8)
- `05-ml-feature-blueprints.md` (P9-P12)
- `06-mlops-security-deployment-roadmap.md` (P13 + release/rollback matrix)
