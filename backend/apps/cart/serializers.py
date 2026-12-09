"""Serializers for cart endpoints."""
from __future__ import annotations

from decimal import Decimal

from rest_framework import serializers

from apps.catalog.models import Product
from apps.catalog.serializers import ProductListSerializer

from .models import MAX_ITEM_QUANTITY, Cart, CartItem


def _money(value: Decimal) -> str:
    return format(value, ".2f")


class CartLineSerializer(serializers.ModelSerializer):
    product = ProductListSerializer(read_only=True)
    line_total = serializers.SerializerMethodField()

    class Meta:
        model = CartItem
        fields = (
            "id",
            "product",
            "quantity",
            "line_total",
            "created_at",
            "updated_at",
        )
        read_only_fields = fields

    def get_line_total(self, obj: CartItem) -> str:
        return _money(obj.product.price * obj.quantity)


class CartSerializer(serializers.ModelSerializer):
    items = CartLineSerializer(many=True, read_only=True)
    item_count = serializers.SerializerMethodField()
    distinct_item_count = serializers.SerializerMethodField()
    totals = serializers.SerializerMethodField()

    class Meta:
        model = Cart
        fields = (
            "id",
            "items",
            "item_count",
            "distinct_item_count",
            "totals",
            "created_at",
            "updated_at",
        )
        read_only_fields = fields

    def get_item_count(self, obj: Cart) -> int:
        return sum(item.quantity for item in obj.items.all())

    def get_distinct_item_count(self, obj: Cart) -> int:
        return len(obj.items.all())

    def get_totals(self, obj: Cart) -> list[dict]:
        totals: dict[str, Decimal] = {}
        for item in obj.items.all():
            currency = item.product.currency or "INR"
            totals[currency] = (
                totals.get(currency, Decimal("0.00"))
                + item.product.price * item.quantity
            )
        return [
            {"currency": currency, "subtotal": _money(value)}
            for currency, value in sorted(totals.items())
        ]


class CartItemCreateSerializer(serializers.Serializer):
    product = serializers.SlugRelatedField(
        slug_field="slug",
        queryset=Product.objects.all(),
    )
    quantity = serializers.IntegerField(
        min_value=1,
        max_value=MAX_ITEM_QUANTITY,
        default=1,
    )


class CartItemUpdateSerializer(serializers.Serializer):
    quantity = serializers.IntegerField(
        min_value=1,
        max_value=MAX_ITEM_QUANTITY,
    )
