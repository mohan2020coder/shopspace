# Implementation Docs Index

This folder contains implementation-only planning docs (what will be implemented, how, DB/API/tests/rollback). No code was changed.

## Read order
1. `00-master-implementation-roadmap.md` — all phases map (P0-P13), sequencing, DoD.
2. `01-core-platform-improvements.md` — P0-P2 (CI/safety, permissions/idempotency, guest cart/reservation expiry).
3. `02-marketplace-orders-payments-shipping.md` — P3-P4 (suborders, real payment/refunds, shipping provider interface).
4. `03-search-analytics-events.md` — P5-P6 (FTS/search analytics, transactional outbox/events).
5. `04-ml-platform-foundation-and-data.md` — P7-P8 (independent `shopsphere-ml` repo, ingestion/features).
6. `05-ml-feature-blueprints.md` — P9-P12 (recommendations, search intelligence, forecasting, risk/review intelligence).
7. `06-mlops-security-deployment-roadmap.md` — P13 (MLOps/security/observability, rollback matrix, checklist).

## Key constraints
- ML platform is **independent** (separate repo/service/DB/deploy). No ML in Django.
- ShopSphere remains source of truth for users/catalog/inventory/orders/payments.
- Core commerce must degrade gracefully when ML is unavailable.
