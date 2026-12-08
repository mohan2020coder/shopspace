"""Serializers for inventory endpoints."""
from rest_framework import serializers

from apps.catalog.models import Product

from . import services
from .models import Inventory


class InventoryProductSerializer(serializers.ModelSerializer):
    seller_email = serializers.EmailField(source="seller.email", read_only=True)
    category = serializers.CharField(source="category.name", read_only=True)

    class Meta:
        model = Product
        fields = ("id", "name", "slug", "sku", "seller_email", "category")
        read_only_fields = fields


class InventoryReadSerializer(serializers.ModelSerializer):
    product = InventoryProductSerializer(read_only=True)
    available_quantity = serializers.IntegerField(read_only=True)
    stock_status = serializers.CharField(read_only=True)

    class Meta:
        model = Inventory
        fields = (
            "id",
            "product",
            "quantity",
            "reserved_quantity",
            "available_quantity",
            "low_stock_threshold",
            "track_inventory",
            "allow_backorder",
            "stock_status",
            "created_at",
            "updated_at",
        )
        read_only_fields = fields


class InventoryWriteSerializer(serializers.ModelSerializer):
    note = serializers.CharField(
        write_only=True, required=False, allow_blank=True, max_length=255
    )

    class Meta:
        model = Inventory
        fields = (
            "quantity",
            "low_stock_threshold",
            "track_inventory",
            "allow_backorder",
            "note",
        )
        extra_kwargs = {
            "quantity": {"required": False, "min_value": 0},
            "low_stock_threshold": {"required": False, "min_value": 0},
            "track_inventory": {"required": False},
            "allow_backorder": {"required": False},
        }

    def update(self, instance, validated_data):
        note = validated_data.pop("note", "")
        return services.update_inventory(
            instance,
            validated_data,
            user=self.context["request"].user,
            note=note,
        )


class InventoryAdjustSerializer(serializers.Serializer):
    quantity_delta = serializers.IntegerField()
    reason = serializers.CharField(
        required=False, allow_blank=True, max_length=255
    )
