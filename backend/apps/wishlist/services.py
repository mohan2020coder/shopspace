"""Wishlist write operations."""
from __future__ import annotations

from django.db import transaction
from rest_framework.exceptions import ValidationError

from apps.catalog.models import Product

from .models import WishlistItem


@transaction.atomic
def add_item(user, product: Product) -> tuple[WishlistItem, bool]:
    if product.status != Product.Status.ACTIVE:
        raise ValidationError(
            {"product": "This product is not available to save."}
        )
    return WishlistItem.objects.get_or_create(user=user, product=product)


@transaction.atomic
def remove_item(item: WishlistItem) -> None:
    item.delete()
