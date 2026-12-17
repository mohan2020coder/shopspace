from collections import defaultdict
from decimal import Decimal, ROUND_HALF_UP

from django.contrib.auth import get_user_model
from django.db.models import Count, QuerySet, Sum

from .models import CommissionRecord, Settlement

MONEY = Decimal("0.01")


def money(value) -> Decimal:
    return Decimal(value or 0).quantize(MONEY, rounding=ROUND_HALF_UP)


def _money_buckets(qs) -> list[dict]:
    rows = (
        qs.values("currency")
        .annotate(
            record_count=Count("id"),
            gross_amount=Sum("gross_amount"),
            commission_amount=Sum("commission_amount"),
            seller_earning=Sum("seller_earning"),
        )
        .order_by("currency")
    )
    return [
        {
            "currency": row["currency"],
            "record_count": row["record_count"],
            "gross_amount": str(money(row["gross_amount"])),
            "commission_amount": str(money(row["commission_amount"])),
            "seller_earning": str(money(row["seller_earning"])),
        }
        for row in rows
    ]


def _sum_earning(qs) -> Decimal:
    return money(qs.aggregate(total=Sum("seller_earning"))["total"])


def commission_summary(qs: QuerySet[CommissionRecord]) -> dict:
    pending = qs.filter(status=CommissionRecord.Status.PENDING)
    ready = pending.filter(settlement__isnull=True)
    awaiting = pending.filter(settlement__isnull=False)
    settled = qs.filter(status=CommissionRecord.Status.SETTLED)
    refunded = qs.filter(status=CommissionRecord.Status.REFUNDED)
    return {
        "pending_count": pending.count(),
        "ready_count": ready.count(),
        "awaiting_count": awaiting.count(),
        "settled_count": settled.count(),
        "refunded_count": refunded.count(),
        "pending_earning": str(_sum_earning(pending)),
        "ready_earning": str(_sum_earning(ready)),
        "awaiting_earning": str(_sum_earning(awaiting)),
        "settled_earning": str(_sum_earning(settled)),
        "total_earning": str(_sum_earning(settled)),
        "pending_by_currency": _money_buckets(pending),
        "ready_by_currency": _money_buckets(ready),
        "awaiting_by_currency": _money_buckets(awaiting),
        "settled_by_currency": _money_buckets(settled),
    }


def seller_commissions(user) -> QuerySet[CommissionRecord]:
    return CommissionRecord.objects.select_related(
        'order', 'order_item', 'seller', 'settlement'
    ).filter(seller=user)


def admin_commissions() -> QuerySet[CommissionRecord]:
    return CommissionRecord.objects.select_related(
        'order', 'order_item', 'seller', 'settlement'
    ).all()


def _settlement_summary(qs: QuerySet[Settlement]) -> dict:
    pending = qs.filter(status=Settlement.Status.PENDING)
    paid = qs.filter(status=Settlement.Status.PAID)
    return {
        "pending_count": pending.count(),
        "paid_count": paid.count(),
        "cancelled_count": qs.filter(status=Settlement.Status.CANCELLED).count(),
        "pending_by_currency": _money_buckets(pending),
        "paid_by_currency": _money_buckets(paid),
    }


def _seller_summaries() -> list[dict]:
    rows = (
        CommissionRecord.objects.values(
            "seller_id",
            "seller__email",
            "seller__seller_profile__store_name",
            "currency",
            "status",
            "settlement",
        )
        .annotate(
            record_count=Count("id"),
            gross_amount=Sum("gross_amount"),
            commission_amount=Sum("commission_amount"),
            seller_earning=Sum("seller_earning"),
        )
        .order_by("seller__seller_profile__store_name", "seller__email", "currency")
    )

    sellers: dict[int, dict] = defaultdict(
        lambda: {
            "seller_id": None,
            "seller_name": "",
            "store_name": "",
            "ready_count": 0,
            "awaiting_count": 0,
            "settled_count": 0,
            "refunded_count": 0,
            "ready_by_currency": defaultdict(lambda: money(0)),
        }
    )

    for row in rows:
        entry = sellers[row["seller_id"]]
        entry["seller_id"] = row["seller_id"]
        entry["seller_name"] = row["seller__email"] or ""
        entry["store_name"] = row["seller__seller_profile__store_name"] or ""
        amount = money(row["seller_earning"])
        if row["status"] == CommissionRecord.Status.PENDING and row["settlement"] is None:
            entry["ready_count"] += row["record_count"]
            entry["ready_by_currency"][row["currency"]] += amount
        elif row["status"] == CommissionRecord.Status.PENDING:
            entry["awaiting_count"] += row["record_count"]
        elif row["status"] == CommissionRecord.Status.SETTLED:
            entry["settled_count"] += row["record_count"]
        elif row["status"] == CommissionRecord.Status.REFUNDED:
            entry["refunded_count"] += row["record_count"]

    result = []
    for entry in sellers.values():
        entry["ready_by_currency"] = [
            {"currency": currency, "seller_earning": str(money(amount))}
            for currency, amount in sorted(entry["ready_by_currency"].items())
        ]
        result.append(entry)
    return result


def admin_commission_summary() -> dict:
    summary = commission_summary(admin_commissions())
    summary["sellers"] = _seller_summaries()
    summary["settlements"] = _settlement_summary(Settlement.objects.all())
    return summary


def seller_settlements(user) -> QuerySet[Settlement]:
    return Settlement.objects.filter(seller=user)


def admin_settlements() -> QuerySet[Settlement]:
    return Settlement.objects.select_related('seller', 'seller__seller_profile').all()
