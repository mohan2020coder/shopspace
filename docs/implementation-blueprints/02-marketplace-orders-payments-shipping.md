# 02 — Marketplace Orders, Payments, Shipping (Implementation) — P3-P4

**Status:** Proposed | **Repo:** ShopSphere monolith

## P3 — Parent Order + Seller Suborders (Marketplace Model)
### Objective
Support multi-seller fulfillment, partial shipment/cancel/refund, and clean seller operations.

### What will be implemented
- CORE-003: parent `Order` + `SellerOrder` (suborder) model.
- Per-seller status, totals, shipment, commission linkage.
- Backward-compatible API transition.

### How
1. **Design ADR:** confirm state machine (parent derived from suborders).
2. **DB additive migration:**
   - Create `orders_sellerorder` (order FK, seller FK, status, subtotal/discount/shipping/total, currency, timestamps).
   - Add `seller_order` FK to `orders_orderitem` (nullable first).
   - Backfill: group existing items by (order,seller) -> create SellerOrder; set FK.
   - Make FK non-null after backfill.
3. **Service changes:** checkout creates parent order + seller suborders atomically; totals roll up.
4. **Status rules:** seller can manage only own suborder; admin can manage parent/suborder with constraints; parent status derived (e.g., all delivered => delivered; partial shipped => partially_shipped).
5. **APIs:** keep existing `/api/orders/` customer view; add `/api/orders/{number}/suborders/` or embed suborders; seller endpoints use SellerOrder.
6. **Commissions/returns:** attach to order item/suborder; settlements by seller remain.

### Files likely affected
- Modify: `apps/orders/models.py`, `services.py`, `selectors.py`, `serializers.py`, `views.py`, `urls.py`; `apps/payments/services.py`; `apps/returns/*`; `apps/commissions/*`; seller/admin frontend order pages.
- Create: migrations, `test_suborders_checkout.py`, `test_partial_fulfillment.py`.

### DB changes
- New `SellerOrder`; FK on `OrderItem`; new statuses (`partially_shipped`, `partially_delivered`, `partially_cancelled` as needed).

### Tests / Acceptance
- Multi-seller checkout creates one parent + N seller suborders.
- Seller sees/updates only own suborder.
- Partial ship/cancel does not affect other seller suborders.
- Existing single-seller orders still readable.

### Rollback
Dual-read during rollout; keep old fields until stable; rollback by disabling new endpoints/flags and retaining additive tables.

---

## P4 — Real Payments, Refunds, Shipping Provider Interface
### Objective
Move from sandbox-only to production-ready payment/shipping abstractions.

### What will be implemented
- CORE-010: real payment provider adapter (e.g., Razorpay/Stripe) behind existing provider interface.
- CORE-011: refund API + webhook handling.
- CORE-012: shipping provider adapter interface (rate/tracking webhooks) with manual fallback.

### How
1. **Payment provider:**
   - Extend `payments/providers.py` with `RazorpayProvider` (or chosen) implementing create_intent/verify/parse_webhook/refund.
   - Store provider secrets in env/secret manager; never DB/plain logs.
   - Add webhook idempotency for refund/dispute events.
2. **Refunds:**
   - Add `Refund` model (payment FK, amount, reason, provider_refund_id, status).
   - Service: admin/approved flow creates refund request; provider call; webhook confirms.
   - Update order/payment/commission/refund states transactionally.
3. **Shipping adapter:**
   - Define `ShippingProvider` interface (get_rates, create_shipment, track, parse_webhook).
   - Keep manual `ShippingMethod` as fallback provider.
   - Add tracking webhook endpoint with signature verification + idempotency.
4. **COD (optional toggle):** payment method = COD creates payable-on-delivery order; no gateway capture.

### Files likely affected
- Modify: `apps/payments/models.py`, `services.py`, `providers.py`, `views.py`, `urls.py`, settings; `apps/orders/services.py`; `apps/returns/services.py`.
- Create: `apps/payments/refunds.py` or model+service, `apps/shipping/providers.py`, migrations, tests for webhook signature/replay/refund/amount mismatch.

### DB changes
- `payments_refund` table; add provider metadata fields; `shipping_shipment` provider fields/provider_event idempotency table.

### API changes
- `POST /api/admin/payments/{id}/refund/` (or return-driven).
- `POST /api/payments/webhooks/{provider}/` supports new provider.
- `POST /api/shipping/webhooks/{provider}/`.

### Tests / Acceptance
- Sandbox still works. Real provider adapter passes contract tests with mocked HTTP.
- Invalid signature rejected; duplicate event ignored; amount/currency mismatch ignored+logged.
- Refund updates order/payment/commission consistently.
- Order cancellation/refund race handled.

### Rollback
Provider selected by `PAYMENT_PROVIDER` env; switch back to sandbox/manual. Additive migrations only.
