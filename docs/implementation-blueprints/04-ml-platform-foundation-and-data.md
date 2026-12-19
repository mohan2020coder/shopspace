# 04 — Independent ML Platform Foundation & Data (Implementation) — P7-P8

**Status:** Proposed | **Repo:** NEW `shopsphere-ml` (separate) + minimal integration in ShopSphere  
**Critical rule:** No Django ML code. ShopSphere remains system of record for commerce.

## P7 — ML Platform Foundation (Separate Project)
### Objective
Create an independently deployable ML platform skeleton.

### What will be implemented
- ML-001: separate repo `shopsphere-ml` with FastAPI service + worker.
- ML-002: isolated Python env/packaging (uv/poetry/pip-tools).
- ML-003: own Postgres/Redis/object storage (MinIO/S3-compatible) + Docker Compose.
- ML-004: auth between services (service token/JWT m2m), health/metrics/logging.

### How
1. **Repo structure:**
```text
shopsphere-ml/
  api/ (FastAPI app)
  workers/ (Celery/RQ/Prefect tasks)
  pipelines/ (ingest/feature/train/evaluate)
  models/ (model definitions, not artifacts)
  registry/ (metadata)
  storage/ (adapters)
  schemas/ (Pydantic/event schemas)
  tests/
  docker/
  docs/
  pyproject.toml
```
2. **Services (initial, minimal):** one FastAPI app (serving + ingestion endpoints) + one worker process; separate containers.
3. **Storage:** ML Postgres for events/features/model metadata; Redis for cache/queue; object storage for datasets/artifacts.
4. **API surface (v1):** `/health`, `/ready`, `/v1/recommendations/*`, `/v1/ingest/events` (internal), `/v1/models/status`.
5. **Security:** service-to-service bearer token (rotated), request validation, rate limits, no PII in logs.
6. **Observability:** structured logs, Prometheus metrics endpoint, OpenTelemetry hooks optional.
7. **CI:** lint (ruff), tests (pytest), type check (mypy), docker build.

### Files/components created (new repo)
- `api/main.py`, routers, deps/auth, config.
- `docker/Dockerfile.api`, `Dockerfile.worker`, `docker-compose.yml`.
- `schemas/events.py`, `schemas/recommendations.py`.
- `.github/workflows/ci.yml`.

### DB/storage (ML-owned)
- `ml_event_raw`, `ml_event_dead_letter`, `ml_feature_product_daily`, `ml_model_registry`, `ml_prediction_log`.

### Tests / Acceptance
- `docker compose up` starts API+worker+db+redis.
- `/health` and `/ready` pass; auth required for internal endpoints.
- Can ingest sample event and store raw record.

### Rollback
Independent deploy; ShopSphere unaffected. Disable ShopSphere->ML calls by feature flag.

---

## P8 — Data Ingestion & Feature Pipeline
### Objective
Build reliable data flow from ShopSphere to ML platform.

### What will be implemented
- DATA-010: event ingestion endpoint + queue.
- DATA-011: validation, dedupe, DLQ.
- DATA-012: curated datasets/features for first ML use cases.
- DATA-013: batch export/backfill from ShopSphere.

### How
1. **Ingestion:** ShopSphere outbox publisher posts batches to `POST /v1/ingest/events` (mTLS/service token). ML returns per-event ack.
2. **Validation:** Pydantic schemas per event_type+version; invalid -> DLQ with reason.
3. **Dedupe:** unique `event_id`; upsert/ignore duplicates.
4. **Storage layers:**
   - Raw: append-only `ml_event_raw` (JSONB + metadata).
   - Curated: normalized tables (`ml_product_interactions`, `ml_order_facts`, `ml_search_events`).
   - Features: daily aggregates (`product_views_7d`, `cart_adds_7d`, `purchase_count_30d`, etc.).
5. **Backfill:** ShopSphere management command exports historical orders/products/reviews to signed object storage files or paginated API; ML worker imports.
6. **Data quality:** row counts, null checks, freshness checks, schema drift alerts.

### Event schema (v1 example)
```json
{
  "event_id":"uuid","event_type":"product.viewed.v1","schema_version":1,
  "occurred_at":"2026-12-19T10:00:00Z","source":"storefront",
  "user_id":123,"anonymous_session_id":"sess_x",
  "payload":{"product_id":1,"seller_id":2,"category_id":3,"price":"99.00","currency":"INR"}
}
```

### Files/components affected
- shopsphere-ml: `api/routers/ingest.py`, `workers/consume_events.py`, `pipelines/validate.py`, `pipelines/build_features.py`, migrations, tests.
- ShopSphere: outbox publisher config, backfill command `export_ml_events`.

### Tests / Acceptance
- Duplicate event_id ingested once.
- Invalid schema goes to DLQ.
- Feature job produces reproducible daily features.
- Backfill loads historical orders/products.

### Rollback
Stop publisher; ML ingestion can be paused; ShopSphere outbox retains events for replay.
