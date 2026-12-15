"""Serializers for shipping methods and delivery tracking."""
from __future__ import annotations

from rest_framework import serializers

from .models import Shipment, ShipmentEvent, ShippingMethod


class ShippingMethodSerializer(serializers.ModelSerializer):
    estimated_delivery_label = serializers.SerializerMethodField()

    class Meta:
        model = ShippingMethod
        fields = (
            "id",
            "name",
            "code",
            "description",
            "rate",
            "currency",
            "free_shipping_threshold",
            "estimated_days_min",
            "estimated_days_max",
            "estimated_delivery_label",
            "is_active",
            "ordering",
            "created_at",
            "updated_at",
        )

    def get_estimated_delivery_label(self, obj: ShippingMethod) -> str:
        low = obj.estimated_days_min
        high = obj.estimated_days_max
        if low == high:
            return f"{low} day{'s' if low != 1 else ''}"
        return f"{low}-{high} days"


class ShipmentEventSerializer(serializers.ModelSerializer):
    created_by_email = serializers.CharField(
        source="created_by.email",
        read_only=True,
        default="",
    )

    class Meta:
        model = ShipmentEvent
        fields = (
            "id",
            "status",
            "description",
            "location",
            "occurred_at",
            "created_by_email",
        )
        read_only_fields = fields


class ShipmentSerializer(serializers.ModelSerializer):
    events = ShipmentEventSerializer(many=True, read_only=True)
    status_label = serializers.CharField(
        source="get_status_display",
        read_only=True,
    )

    class Meta:
        model = Shipment
        fields = (
            "carrier",
            "tracking_number",
            "tracking_url",
            "status",
            "status_label",
            "estimated_delivery_date",
            "shipped_at",
            "delivered_at",
            "events",
            "created_at",
            "updated_at",
        )
        read_only_fields = fields


class ShipmentUpdateSerializer(serializers.Serializer):
    carrier = serializers.CharField(
        max_length=100, required=False, allow_blank=True
    )
    tracking_number = serializers.CharField(
        max_length=100, required=False, allow_blank=True
    )
    tracking_url = serializers.URLField(
        max_length=200, required=False, allow_blank=True
    )
    status = serializers.ChoiceField(
        choices=Shipment.Status.choices,
        required=False,
    )
    estimated_delivery_date = serializers.DateField(
        required=False,
        allow_null=True,
    )
    description = serializers.CharField(
        max_length=255, required=False, allow_blank=True
    )
    location = serializers.CharField(
        max_length=150, required=False, allow_blank=True
    )

    def validate_status(self, value):
        if not value:
            raise serializers.ValidationError("Choose a shipment status.")
        return value
