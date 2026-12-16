"""Serializers for checkout and order management endpoints."""
from __future__ import annotations

from rest_framework import serializers

from apps.shipping.serializers import ShipmentSerializer, ShipmentUpdateSerializer
from . import selectors
from .models import Order, OrderItem


class OrderItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderItem
        fields = (
            "id",
            "product",
            "seller",
            "product_name",
            "product_slug",
            "sku",
            "seller_name",
            "image_url",
            "currency",
            "base_unit_price",
            "unit_price",
            "quantity",
            "line_subtotal",
            "discount_amount",
            "line_total",
            "promotion_name",
        )
        read_only_fields = fields


class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, read_only=True)
    item_count = serializers.SerializerMethodField()
    customer = serializers.SerializerMethodField()
    shipment = ShipmentSerializer(read_only=True)
    latest_return = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = (
            "id",
            "number",
            "status",
            "payment_status",
            "customer",
            "currency",
            "subtotal",
            "discount_total",
            "coupon_code",
            "coupon_discount",
            "shipping_total",
            "shipping_method_code",
            "shipping_method_name",
            "shipping_rate",
            "total",
            "shipping_name",
            "shipping_phone",
            "shipping_address1",
            "shipping_address2",
            "shipping_city",
            "shipping_state",
            "shipping_postal_code",
            "shipping_country",
            "customer_note",
            "items",
            "item_count",
            "shipment",
            "latest_return",
            "placed_at",
            "paid_at",
            "updated_at",
            "delivered_at",
            "cancelled_at",
            "cancellation_reason",
        )
        read_only_fields = fields

    def get_item_count(self, obj: Order) -> int:
        return sum(item.quantity for item in obj.items.all())

    def get_customer(self, obj: Order) -> dict:
        return {
            "id": obj.user_id,
            "email": obj.user.email,
            "first_name": obj.user.first_name,
            "last_name": obj.user.last_name,
        }

    def get_latest_return(self, obj: Order):
        rr = obj.return_requests.order_by("-created_at").first()
        if rr is None:
            return None
        return {
            "id": rr.id,
            "status": rr.status,
            "reason": rr.reason,
            "refund_amount": str(rr.refund_amount),
            "currency": rr.currency,
            "requested_at": rr.requested_at,
            "refunded_at": rr.refunded_at,
        }


class SellerOrderSerializer(serializers.ModelSerializer):
    items = serializers.SerializerMethodField()
    item_count = serializers.SerializerMethodField()
    seller_subtotal = serializers.SerializerMethodField()
    seller_discount = serializers.SerializerMethodField()
    seller_total = serializers.SerializerMethodField()
    can_manage_status = serializers.SerializerMethodField()
    shipment = ShipmentSerializer(read_only=True)
    latest_return = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = (
            "number",
            "status",
            "payment_status",
            "currency",
            "shipping_name",
            "shipping_phone",
            "shipping_address1",
            "shipping_address2",
            "shipping_city",
            "shipping_state",
            "shipping_postal_code",
            "shipping_country",
            "customer_note",
            "shipping_total",
            "shipping_method_name",
            "items",
            "item_count",
            "seller_subtotal",
            "seller_discount",
            "seller_total",
            "can_manage_status",
            "shipment",
            "latest_return",
            "placed_at",
            "paid_at",
            "updated_at",
            "delivered_at",
            "cancelled_at",
            "cancellation_reason",
        )
        read_only_fields = fields

    def _items(self, obj: Order):
        return getattr(obj, "seller_items", [])

    def get_items(self, obj: Order) -> list[dict]:
        return OrderItemSerializer(self._items(obj), many=True).data

    def get_item_count(self, obj: Order) -> int:
        return sum(item.quantity for item in self._items(obj))

    def get_seller_subtotal(self, obj: Order) -> str:
        return format(
            sum((item.line_subtotal for item in self._items(obj)), start=0),
            ".2f",
        )

    def get_seller_discount(self, obj: Order) -> str:
        return format(
            sum((item.discount_amount for item in self._items(obj)), start=0),
            ".2f",
        )

    def get_seller_total(self, obj: Order) -> str:
        return format(
            sum((item.line_total for item in self._items(obj)), start=0),
            ".2f",
        )

    def get_can_manage_status(self, obj: Order) -> bool:
        request = self.context.get("request")
        user = getattr(request, "user", None)
        if not user or not getattr(user, "is_authenticated", False):
            return False
        return selectors.seller_can_manage(obj, user)

    def get_latest_return(self, obj: Order):
        rr = obj.return_requests.order_by("-created_at").first()
        if rr is None:
            return None
        return {"id": rr.id, "status": rr.status, "reason": rr.reason, "refund_amount": str(rr.refund_amount), "currency": rr.currency, "requested_at": rr.requested_at, "refunded_at": rr.refunded_at}


class CheckoutSerializer(serializers.Serializer):
    shipping_name = serializers.CharField(max_length=150)
    shipping_phone = serializers.CharField(max_length=32)
    shipping_address1 = serializers.CharField(max_length=255)
    shipping_address2 = serializers.CharField(
        max_length=255, required=False, allow_blank=True, default=""
    )
    shipping_city = serializers.CharField(max_length=100)
    shipping_state = serializers.CharField(max_length=100)
    shipping_postal_code = serializers.CharField(max_length=20)
    shipping_country = serializers.CharField(
        max_length=100, required=False, allow_blank=False, default="India"
    )
    customer_note = serializers.CharField(
        required=False, allow_blank=True, default=""
    )


class OrderStatusSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=Order.Status.choices)
    carrier = serializers.CharField(max_length=100, required=False, allow_blank=True, default="")
    tracking_number = serializers.CharField(max_length=100, required=False, allow_blank=True, default="")
    tracking_url = serializers.URLField(required=False, allow_blank=True, default="")
    estimated_delivery_date = serializers.DateField(required=False, allow_null=True)
    description = serializers.CharField(max_length=255, required=False, allow_blank=True, default="")
    location = serializers.CharField(max_length=150, required=False, allow_blank=True, default="")


class CancelOrderSerializer(serializers.Serializer):
    reason = serializers.CharField(
        max_length=255, required=False, allow_blank=True, default=""
    )


class OrderShipmentUpdateSerializer(ShipmentUpdateSerializer):
    pass
