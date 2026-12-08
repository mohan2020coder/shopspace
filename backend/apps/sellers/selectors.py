"""Read queries for seller profiles."""
from __future__ import annotations

from django.db.models import Count, QuerySet

from .models import SellerProfile


def seller_queryset(*, approved_only: bool = False) -> QuerySet[SellerProfile]:
    queryset = SellerProfile.objects.select_related("user").annotate(
        products_count=Count("user__products")
    )
    if approved_only:
        queryset = queryset.filter(status=SellerProfile.Status.APPROVED)
    return queryset.order_by("store_name", "id")


def list_sellers(*, approved_only: bool = False) -> QuerySet[SellerProfile]:
    return seller_queryset(approved_only=approved_only)


def get_seller_by_slug(
    slug: str, *, approved_only: bool = False
) -> SellerProfile | None:
    return seller_queryset(approved_only=approved_only).filter(slug=slug).first()
