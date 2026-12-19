# 03 — Search, Analytics, and Event Foundation (Implementation) — P5-P6

**Status:** Proposed | **Repos:** ShopSphere (P5/P6), event contracts consumed later by shopsphere-ml

## P5 — Search and Analytics Improvements
### Objective
Improve product discovery and trustworthy business metrics without adding heavy infra first.

### What will be implemented
- CORE-020: PostgreSQL full-text search (FTS) + ranking + filters.
- DATA-002: search analytics events (query, results count, click, add-to-cart from search).
- CORE-021: analytics correctness (cohort/retention base, metric definitions).

### How
1. **FTS (Postgres first):**
   - Add `search_vector` (tsvector) + GIN index on Product.
   - Update vector on product save (signal or generated field strategy depending on Django/Postgres version).
   - Query uses `SearchQuery/SearchRank` with fallback to trigram/icontains for short queries.
   - Keep existing filters/pagination.
2. **Search events (minimal, internal):** create `analytics_searchlog` or event outbox records: query, user/session, filters, result_count, zero_result, clicked_product_id, timestamp.
3. **Storefront:** send search/click events via lightweight endpoint `/api/events/search/` (rate-limited, anonymized session id).
4. **Analytics:** define metric glossary; add cohort/retention queries (weekly cohorts by first order), product conversion funnel.
5. **Dashboards:** materialize daily aggregates (management command/Celery beat) to reduce heavy live queries.

### Files likely affected
- Modify: `apps/catalog/models.py`, `selectors.py`, `views.py`; `apps/analytics/selectors.py`, `views.py`, `urls.py`; storefront search components.
- Create: migrations (FTS), `apps/analytics/models.py` for SearchLog/DailyMetric (or `apps/events`), tasks, tests.

### DB changes
- Product `search_vector` + GIN index; optional trigram extension migration (if approved).
- `analytics_searchlog` / `analytics_dailysalesmetric` tables.

### Tests / Acceptance
- Search returns relevant results for name/brand/category/SKU; typo tolerance basic (trigram) optional.
- p95 search latency measured; no N+1.
- Search events captured with consent-safe anonymous session.
- Dashboard numbers match SQL definitions (reconciliation test).

### Rollback
Feature flag `USE_FTS_SEARCH=false` falls back to existing icontains.

---

## P6 — Transactional Outbox & Domain Events (ML/Data Foundation)
### Objective
Reliably publish business events for ML and integrations without dual-write loss.

### What will be implemented
- DATA-001: transactional outbox table + publisher.
- DATA-003: versioned event schemas and catalogue.
- DATA-004: idempotent consumer contract.

### How
1. **Outbox table (`common_outboxevent`):** id UUID, event_type, schema_version, aggregate_type/id, occurred_at, payload JSON, status (pending/published/failed), publish_attempts, idempotency_key.
2. **Write path:** within same DB transaction as business change, write outbox row (checkout, order_status_changed, payment_status_changed, product_updated, inventory_changed, review_created, cart_item_added etc.).
3. **Publisher:** Celery beat task polls pending rows in batches with row locking (`select_for_update skip_locked`); publishes to target (initially webhook/HTTP to ML ingestion or Redis stream; broker choice later). Marks published on ack.
4. **Idempotency:** event_id immutable; consumers must dedupe by event_id.
5. **Schema versioning:** `event_type.v1` JSON schema docs; backward-compatible changes only.
6. **Observability:** outbox lag metric, failed count, DLQ/retry.

### Files likely affected
- Create: `backend/apps/common/outbox.py`, `models.py` (or `apps/events` app), `tasks.py`, `serializers/schemas.py`, migrations, tests.
- Modify: `orders/services.py`, `payments/services.py`, `cart/services.py`, `catalog/services.py`, `inventory/services.py`, settings beat schedule.

### DB changes
- `common_outboxevent` + indexes `(status, occurred_at)`, `(aggregate_type, aggregate_id)`.

### API/Event contracts (initial)
- Internal publisher; optional `POST /api/internal/events/publish-batch/` not required.
- Event envelope:
```json
{"event_id":"uuid","event_type":"order.completed.v1","occurred_at":"2026-01-01T00:00:00Z","producer":"shopsphere","schema_version":1,"aggregate":{"type":"order","id":"SS-..."},"payload":{}}
```

### Tests / Acceptance
- Event written atomically with business transaction (rollback business => no event).
- Publisher retries safely; duplicate publish does not create duplicate event_id.
- Outbox lag visible; failed events alert.

### Rollback
Disable publisher task; keep writing outbox rows (safe) or disable by feature flag. No impact on core flows.
