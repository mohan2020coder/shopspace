"""Read queries for wishlists."""
from __future__ import annotations

from django.db.models import QuerySet

from .models import WishlistItem


def wishlist_queryset() -> QuerySet[WishlistItem]:
    return WishlistItem.objects.select_related(
        "product",
        "product__inventory",
        "product__seller",
        "product__category",
        "product__brand",
    ).prefetch_related("product__images")
