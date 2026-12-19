# 05 — ML Feature Blueprints (Implementation) — P9-P12

**Status:** Proposed | **Repo:** shopsphere-ml (primary), ShopSphere (read-only integration only)  
**Rule:** ML outputs are advisory. Price/stock/order/payment truth remains in ShopSphere.

## P9 — Recommendations (First ML Feature)
### What will be implemented
- ML-010 Popular/trending products (rules + time-window aggregates).
- ML-011 Similar products (content-based TF-IDF/embeddings).
- ML-012 Personalized recommendations (collaborative/interaction-based) after data threshold.
- ML-013 Storefront integration with fallback.

### How
1. **Data inputs:** product catalog snapshot, product interactions, orders, ratings.
2. **Batch jobs:** compute trending scores and similarity matrix daily/hourly; store in ML DB/Redis.
3. **Serve APIs:**
   - `GET /v1/recommendations/trending?limit=20`
   - `GET /v1/recommendations/similar/{product_id}?limit=20`
   - `GET /v1/recommendations/personalized?user_id=&session_id=&limit=20`
4. **Fallback:** if ML unavailable/low confidence/cold start, return popular-in-category or ShopSphere featured products.
5. **ShopSphere integration:** storefront server-side calls ML with timeout (150-300ms), circuit breaker, cache; on failure use existing product list.
6. **Feedback events:** impression/click/add-to-cart events back to outbox.

### DB/Storage
- `ml_product_similarity`, `ml_trending_scores`, `ml_reco_cache`, model artifact in object storage.

### Tests / Acceptance
- API returns valid in-stock/active product IDs only after ShopSphere filter/check.
- p95 < 200ms for cached responses.
- Fallback works when ML down.
- Offline eval: CTR proxy, coverage, diversity, cold-start rate.

### Rollback
Feature flag off; storefront uses existing catalog endpoints.

---

## P10 — Search Intelligence
### What will be implemented
- ML-020 semantic candidate retrieval (optional embeddings + pgvector).
- ML-021 re-ranking (rules/learned later).
- ML-022 synonym/typo suggestions from search logs.

### How
1. Start with Postgres FTS baseline (P5).
2. Build embedding pipeline for product text (name/desc/brand/category) in worker; store vectors in pgvector.
3. Hybrid retrieval: FTS candidates + vector candidates; merge/dedupe; rank by weighted score.
4. Expose `POST /v1/search/rank` (internal) or direct API; ShopSphere keeps final availability/pricing.
5. Log queries/clicks for relevance tuning.

### Tests / Acceptance
- Zero-result rate decreases; click-through improves on A/B or offline test set.
- No PII leakage; timeout fallback to FTS.

### Rollback
Disable semantic/rerank flag; keep FTS.

---

## P11 — Demand Forecasting & Seller Insights
### What will be implemented
- ML-030 demand forecast per SKU/seller/category.
- ML-031 stockout risk and replenishment suggestions.

### How
1. Aggregate daily sales/inventory/promotion/price features.
2. Train baseline models (moving average/Prophet-lite/XGBoost) per series with minimum history threshold.
3. Batch predict daily/weekly horizons; store forecasts.
4. Serve `GET /v1/forecast/products/{id}` and seller summary endpoints.
5. Show advisory confidence bands; never auto-change inventory/prices.

### Tests / Acceptance
- MAPE/SMAPE tracked per category; cold-start fallback to category average.
- Forecast freshness < 24h.

### Rollback
Hide insights UI; stop forecast jobs.

---

## P12 — Fraud/Risk & Review Intelligence
### What will be implemented
- ML-040 order/payment risk score (rules + anomaly model).
- ML-041 review sentiment/spam/toxic detection.
- ML-042 seller risk signals.

### How
1. **Risk scoring:** rule engine first (velocity, COD patterns, mismatched signals), then anomaly model. Output `risk_score`, reasons, recommended action.
2. **Integration:** ShopSphere calls risk API at checkout/payment confirmation; result is advisory; manual review queue for high risk.
3. **Review intelligence:** async worker classifies new reviews (sentiment, spam probability); store labels; admin moderation queue.
4. **No automatic blocking** without human-configurable thresholds.

### Tests / Acceptance
- Precision/recall evaluated on labeled set; false-positive rate monitored.
- High-risk orders flagged within SLA; no checkout hard dependency (timeout => allow with log).

### Rollback
Disable scoring/model; keep rules-only or no-op.
