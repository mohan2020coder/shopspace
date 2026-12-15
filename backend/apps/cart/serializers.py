"""Serializers for cart endpoints."""
from __future__ import annotations

from decimal import Decimal

from rest_framework import serializers

from apps.catalog.models import Product
from apps.catalog.serializers import ProductListSerializer

from .models import MAX_ITEM_QUANTITY, Cart, CartItem
from .pricing import price_cart


def _money(value: Decimal) -> str:
    return format(value, ".2f")


class CartLineSerializer(serializers.ModelSerializer):
    product = ProductListSerializer(read_only=True)
    unit_price = serializers.SerializerMethodField()
    line_subtotal = serializers.SerializerMethodField()
    discount_amount = serializers.SerializerMethodField()
    line_total = serializers.SerializerMethodField()

    class Meta:
        model = CartItem
        fields = (
            "id",
            "product",
            "quantity",
            "unit_price",
            "line_subtotal",
            "discount_amount",
            "line_total",
            "created_at",
            "updated_at",
        )
        read_only_fields = fields

    def _line_pricing(self, obj: CartItem):
        pricing = self.context.get("cart_pricing")
        if pricing is None:
            pricing = price_cart(obj.cart)
            self.context["cart_pricing"] = pricing
        return pricing.lines.get(obj.pk)

    def get_unit_price(self, obj: CartItem) -> str:
        line = self._line_pricing(obj)
        value = line.unit_price if line else obj.product.price
        return _money(value)

    def get_line_subtotal(self, obj: CartItem) -> str:
        line = self._line_pricing(obj)
        value = (
            line.line_subtotal if line else obj.product.price * obj.quantity
        )
        return _money(value)

    def get_discount_amount(self, obj: CartItem) -> str:
        line = self._line_pricing(obj)
        return _money(line.discount_amount if line else Decimal("0.00"))

    def get_line_total(self, obj: CartItem) -> str:
        line = self._line_pricing(obj)
        value = line.line_total if line else obj.product.price * obj.quantity
        return _money(value)


class CartSerializer(serializers.ModelSerializer):
    items = CartLineSerializer(many=True, read_only=True)
    item_count = serializers.SerializerMethodField()
    distinct_item_count = serializers.SerializerMethodField()
    totals = serializers.SerializerMethodField()
    coupon = serializers.SerializerMethodField()
    coupon_message = serializers.SerializerMethodField()
    shipping_method = serializers.SerializerMethodField()
    shipping_message = serializers.SerializerMethodField()

    class Meta:
        model = Cart
        fields = (
            "id",
            "items",
            "item_count",
            "distinct_item_count",
            "totals",
            "coupon",
            "coupon_message",
            "shipping_method",
            "shipping_message",
            "created_at",
            "updated_at",
        )
        read_only_fields = fields

    def to_representation(self, instance: Cart):
        if "cart_pricing" not in self.context:
            self.context["cart_pricing"] = price_cart(instance)
        return super().to_representation(instance)

    def _pricing(self, obj: Cart):
        return self.context["cart_pricing"]

    def get_item_count(self, obj: Cart) -> int:
        return sum(item.quantity for item in obj.items.all())

    def get_distinct_item_count(self, obj: Cart) -> int:
        return len(obj.items.all())

    def get_totals(self, obj: Cart) -> list[dict]:
        return [
            {
                "currency": total["currency"],
                "subtotal": _money(total["subtotal"]),
                "discount": _money(total["discount"]),
                "shipping": _money(total.get("shipping", Decimal("0.00"))),
                "total": _money(total["total"]),
            }
            for total in self._pricing(obj).totals
        ]

    def get_coupon(self, obj: Cart) -> dict | None:
        pricing = self._pricing(obj)
        coupon = pricing.coupon
        if coupon is None:
            return None
        return {
            "id": coupon.pk,
            "code": coupon.code,
            "description": coupon.description,
            "discount_type": coupon.discount_type,
            "value": format(coupon.value, ".2f"),
            "currency": coupon.currency,
            "min_order_amount": format(coupon.min_order_amount, ".2f"),
            "max_discount_amount": (
                format(coupon.max_discount_amount, ".2f")
                if coupon.max_discount_amount is not None
                else None
            ),
            "discount_amount": _money(pricing.coupon_discount),
            "applied": (
                pricing.coupon_message is None
                and pricing.coupon_discount > 0
            ),
        }

    def get_coupon_message(self, obj: Cart) -> str | None:
        return self._pricing(obj).coupon_message

    def get_shipping_method(self, obj: Cart) -> dict | None:
        method = self._pricing(obj).shipping_method
        if method is None:
            return None
        from apps.shipping.serializers import ShippingMethodSerializer
        data = ShippingMethodSerializer(method).data
        data["shipping_total"] = _money(self._pricing(obj).shipping_total)
        return data

    def get_shipping_message(self, obj: Cart) -> str | None:
        return self._pricing(obj).shipping_message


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


class CartCouponSerializer(serializers.Serializer):
    code = serializers.CharField(max_length=64, allow_blank=False)


class CartShippingSerializer(serializers.Serializer):
    code = serializers.SlugField(max_length=50, allow_blank=False)
