"""Commission calculation and settlement creation."""
from __future__ import annotations

import secrets
from decimal import Decimal, ROUND_HALF_UP

from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.orders.models import Order

from .models import CommissionRecord, Settlement

MONEY = Decimal("0.01")


def money(value) -> Decimal:
    return Decimal(value).quantize(MONEY, rounding=ROUND_HALF_UP)


def _rate_for_item(item) -> Decimal:
    # precedence: product > category > seller > platform default
    product = getattr(item, "product", None)
    product_rate = getattr(product, "commission_rate", None)
    if product_rate is not None:
        return Decimal(product_rate)

    category = getattr(product, "category", None) if product is not None else None
    category_rate = getattr(category, "commission_rate", None)
    if category_rate is not None:
        return Decimal(category_rate)

    seller = getattr(item, "seller", None)
    profile = getattr(seller, "seller_profile", None)
    seller_rate = getattr(profile, "commission_rate", None)
    if seller_rate is not None:
        return Decimal(seller_rate)
    return Decimal("10.00")


def _ref(reference_prefix: str) -> str:
    return f"{reference_prefix}-{secrets.token_hex(5).upper()}"


@transaction.atomic
def ensure_commissions_for_paid_order(order: Order) -> list[CommissionRecord]:
    """Create commission records once per order item when order is paid."""
    order = Order.objects.select_for_update().prefetch_related("items__seller__seller_profile", "items__product__category").get(pk=order.pk)
    if order.payment_status != Order.PaymentStatus.PAID:
        return []
    created: list[CommissionRecord] = []
    for item in order.items.all():
        if item.seller_id is None:
            continue
        if CommissionRecord.objects.filter(order_item_id=item.pk).exists():
            continue
        gross = money(item.line_total)
        rate = _rate_for_item(item)
        commission = money((gross * rate) / Decimal("100"))
        earning = money(gross - commission)
        created.append(CommissionRecord.objects.create(
            order=order,
            order_item=item,
            seller=item.seller,
            currency=item.currency or order.currency,
            gross_amount=gross,
            commission_rate=rate,
            commission_amount=commission,
            seller_earning=earning,
            status=CommissionRecord.Status.PENDING,
        ))
    return created


@transaction.atomic
def mark_order_commissions_refunded(order: Order) -> int:
    """Mark unsettled commission records refunded when order payment is refunded."""
    qs = CommissionRecord.objects.select_for_update().filter(
        order_id=order.pk, status=CommissionRecord.Status.PENDING, settlement__isnull=True
    )
    return qs.update(status=CommissionRecord.Status.REFUNDED, updated_at=timezone.now())


@transaction.atomic
def create_settlement_for_seller(*, seller, actor=None) -> Settlement:
    records = list(
        CommissionRecord.objects.select_for_update()
        .filter(seller=seller, status=CommissionRecord.Status.PENDING, settlement__isnull=True)
        .order_by("id")
    )
    if not records:
        raise ValidationError({"detail": "No pending commission records to settle."})
    currency = records[0].currency
    if any(r.currency != currency for r in records):
        raise ValidationError({"detail": "Pending commissions have mixed currencies; settle separately."})
    gross = money(sum((r.gross_amount for r in records), Decimal("0")))
    commission = money(sum((r.commission_amount for r in records), Decimal("0")))
    earning = money(sum((r.seller_earning for r in records), Decimal("0")))
    settlement = Settlement.objects.create(
        seller=seller,
        reference=_ref("STL"),
        status=Settlement.Status.PENDING,
        currency=currency,
        gross_amount=gross,
        commission_amount=commission,
        seller_earning=earning,
        note="",
    )
    CommissionRecord.objects.filter(pk__in=[r.pk for r in records]).update(settlement=settlement)
    return settlement


@transaction.atomic
def mark_settlement_paid(settlement: Settlement, *, actor=None, note: str = "") -> Settlement:
    s = Settlement.objects.select_for_update().get(pk=settlement.pk)
    if s.status != Settlement.Status.PENDING:
        raise ValidationError({"detail": "Only pending settlements can be marked paid."})
    s.status = Settlement.Status.PAID
    s.paid_at = timezone.now()
    if note:
        s.note = note[:255]
    s.save(update_fields=("status", "paid_at", "note", "updated_at"))
    CommissionRecord.objects.filter(settlement=s, status=CommissionRecord.Status.PENDING).update(status=CommissionRecord.Status.SETTLED, updated_at=timezone.now())
    return s
