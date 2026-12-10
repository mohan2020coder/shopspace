"""Read queries for carts."""
from __future__ import annotations

from django.db.models import Prefetch, QuerySet

from .models import Cart, CartItem


def _item_queryset():
    return (
        CartItem.objects.select_related(
            "product",
            "product__inventory",
            "product__seller",
            "product__category",
            "product__brand",
        )
        .prefetch_related("product__images")
    )


def cart_queryset() -> QuerySet[Cart]:
    return Cart.objects.select_related("coupon").prefetch_related(
        Prefetch("items", queryset=_item_queryset())
    )


def get_cart(user) -> Cart | None:
    return cart_queryset().filter(user=user).first()
