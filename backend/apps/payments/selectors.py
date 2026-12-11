"""Read queries and filters for payment endpoints."""
from __future__ import annotations

from django.db.models import Q, QuerySet

from .models import Payment

ORDERING_CHOICES = {
    "created_at",
    "-created_at",
    "amount",
    "-amount",
    "paid_at",
    "-paid_at",
}


def payment_queryset() -> QuerySet[Payment]:
    return Payment.objects.select_related("order", "order__user")


def customer_payments(user) -> QuerySet[Payment]:
    return payment_queryset().filter(order__user=user)


def filter_payments(queryset: QuerySet[Payment], params) -> QuerySet[Payment]:
    status = params.get("status")
    if status in Payment.Status.values:
        queryset = queryset.filter(status=status)

    provider = (params.get("provider") or "").strip()
    if provider:
        queryset = queryset.filter(provider=provider)

    search = (params.get("q") or "").strip()
    if search:
        queryset = queryset.filter(
            Q(reference__icontains=search)
            | Q(order__number__icontains=search)
            | Q(order__user__email__icontains=search)
            | Q(provider_payment_id__icontains=search)
        )

    ordering = params.get("ordering") or "-created_at"
    if ordering not in ORDERING_CHOICES:
        ordering = "-created_at"
    return queryset.order_by(ordering, "-id")
