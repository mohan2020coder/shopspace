"""Read queries for promotions and coupons."""
from __future__ import annotations

from django.db.models import Q, QuerySet

from .models import Coupon, Promotion


def promotion_queryset() -> QuerySet[Promotion]:
    return Promotion.objects.select_related(
        "product",
        "category",
        "brand",
        "seller",
    )


def coupon_queryset() -> QuerySet[Coupon]:
    return Coupon.objects.all()


def filter_promotions(queryset: QuerySet[Promotion], params) -> QuerySet[Promotion]:
    search = (params.get("q") or "").strip()
    if search:
        queryset = queryset.filter(
            Q(name__icontains=search) | Q(description__icontains=search)
        )

    scope = (params.get("scope") or "").strip()
    if scope:
        queryset = queryset.filter(scope=scope)

    active = (params.get("active") or "").strip().lower()
    if active in ("1", "true", "yes"):
        queryset = queryset.filter(is_active=True)
    elif active in ("0", "false", "no"):
        queryset = queryset.filter(is_active=False)

    return queryset


def filter_coupons(queryset: QuerySet[Coupon], params) -> QuerySet[Coupon]:
    search = (params.get("q") or "").strip()
    if search:
        queryset = queryset.filter(
            Q(code__icontains=search) | Q(description__icontains=search)
        )

    active = (params.get("active") or "").strip().lower()
    if active in ("1", "true", "yes"):
        queryset = queryset.filter(is_active=True)
    elif active in ("0", "false", "no"):
        queryset = queryset.filter(is_active=False)

    return queryset
