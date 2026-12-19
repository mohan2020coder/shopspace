# 06 — MLOps, Security, Deployment & Rollback (Implementation) — P13

**Status:** Proposed | **Repos:** ShopSphere + shopsphere-ml

## P13 — MLOps, Security, Reliability, Observability
### What will be implemented
- OPS-010 model registry/versioning (MLflow or lightweight DB registry).
- OPS-011 monitoring: API latency, errors, event lag, model metrics, drift.
- SEC-010 m2m auth, secrets, PII controls, rate limits.
- OPS-012 backups/restore/runbooks.

### How
1. **Model registry:** store model name/version, training data window, metrics, artifact URI, status (staging/active/rolled_back).
2. **Deployment:** shadow/canary model routing by config; can roll back to previous version.
3. **Monitoring:** Prometheus/Grafana or cloud equivalent; logs to centralized sink; alerts (5xx, latency, outbox lag, DLQ growth, drift).
4. **Data/PII:** hash/anonymize user identifiers in ML datasets where possible; retention policy; deletion workflow.
5. **Security:** service tokens rotated, TLS in prod, least-privilege DB users, audit logs.
6. **Reliability:** circuit breakers/timeouts/retries with jitter; DLQ for failed events; idempotent jobs.

### Acceptance
- Previous model version can be restored in < 15 min.
- DLQ/lag alerts fire in test.
- Backup restore drill documented.

---

## Release / Rollback Matrix

| Area | Release strategy | Rollback |
|---|---|---|
| DB migration | Additive, expand/contract | Roll forward fix; avoid destructive down in prod |
| API change | Versioned + backward compat | Keep old route/field until clients migrated |
| Checkout/payment | Feature flag + idempotency | Disable flag; reconcile orders/payments |
| Outbox publisher | Dark launch then enable | Stop worker; replay backlog |
| ML recommendation/search | Shadow -> % rollout | Flag off => ShopSphere fallback |
| Risk scoring | Advisory only | Flag off / rules-only |
| Model version | Canary | Switch active version to previous |

## Per-Phase Implementation Checklist Template
- [ ] ADR approved
- [ ] Migration plan (up/down/rollback) reviewed
- [ ] Code + tests merged
- [ ] API/schema/docs updated
- [ ] Security review done
- [ ] Metrics/logs/alerts added
- [ ] Runbook updated
- [ ] Staging verification passed
- [ ] Owner approval for production

## Suggested First 3 Implementation Sprints (practical)
1. **Sprint A (P0-P1):** CI, secret hygiene, permission tests, idempotency, readiness.
2. **Sprint B (P2-P3 start):** guest cart + reservation expiry; suborder ADR + schema migration.
3. **Sprint C (P6-P7):** outbox events in ShopSphere; create `shopsphere-ml` skeleton + ingestion endpoint.
