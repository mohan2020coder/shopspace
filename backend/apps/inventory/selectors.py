"""Read queries and filtering for inventory."""
from __future__ import annotations

from django.db.models import F, Q, QuerySet

from .models import Inventory

ORDERING_CHOICES = {
    "quantity",
    "-quantity",
    "available",
    "-available",
    "updated_at",
    "-updated_at",
    "product__name",
    "-product__name",
}


def inventory_queryset() -> QuerySet[Inventory]:
    return (
        Inventory.objects.select_related(
            "product", "product__seller", "product__category"
        )
        .annotate(available=F("quantity") - F("reserved_quantity"))
    )


def filter_inventory(
    queryset: QuerySet[Inventory],
    params,
    *,
    allow_seller_filter: bool = False,
) -> QuerySet[Inventory]:
    search = (params.get("q") or "").strip()
    if search:
        queryset = queryset.filter(
            Q(product__name__icontains=search)
            | Q(product__sku__icontains=search)
        )

    low_stock = (params.get("low_stock") or "").lower() in ("1", "true", "yes")
    if low_stock:
        queryset = queryset.filter(
            track_inventory=True,
            available__gt=0,
            available__lte=F("low_stock_threshold"),
        )

    out_of_stock = (params.get("out_of_stock") or "").lower() in (
        "1",
        "true",
        "yes",
    )
    if out_of_stock:
        queryset = queryset.filter(
            track_inventory=True,
            available__lte=0,
            allow_backorder=False,
        )

    backorder = (params.get("backorder") or "").lower() in (
        "1",
        "true",
        "yes",
    )
    if backorder:
        queryset = queryset.filter(
            track_inventory=True,
            available__lte=0,
            allow_backorder=True,
        )

    seller = params.get("seller")
    if allow_seller_filter and seller and str(seller).isdigit():
        queryset = queryset.filter(product__seller_id=int(seller))

    ordering = params.get("ordering") or "-updated_at"
    if ordering not in ORDERING_CHOICES:
        ordering = "-updated_at"
    return queryset.order_by(ordering, "-id")


def get_inventory_by_product_slug(slug: str) -> Inventory | None:
    return inventory_queryset().filter(product__slug=slug).first()
