"""Serializers for admin promotion and coupon management."""
from __future__ import annotations

from django.contrib.auth import get_user_model
from rest_framework import serializers

from apps.brands.models import Brand
from apps.catalog.models import Product
from apps.categories.models import Category

from . import services
from .models import Coupon, Promotion

User = get_user_model()

TARGET_FIELDS = ("product", "category", "brand", "seller")
SCOPE_TARGETS = {
    Promotion.Scope.PRODUCT: "product",
    Promotion.Scope.CATEGORY: "category",
    Promotion.Scope.BRAND: "brand",
    Promotion.Scope.SELLER: "seller",
}


class PromotionSerializer(serializers.ModelSerializer):
    product = serializers.PrimaryKeyRelatedField(
        queryset=Product.objects.all(), required=False, allow_null=True
    )
    category = serializers.PrimaryKeyRelatedField(
        queryset=Category.objects.all(), required=False, allow_null=True
    )
    brand = serializers.PrimaryKeyRelatedField(
        queryset=Brand.objects.all(), required=False, allow_null=True
    )
    seller = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.filter(role="seller"),
        required=False,
        allow_null=True,
    )
    slug = serializers.SlugField(required=False, allow_blank=True, max_length=170)
    target_label = serializers.SerializerMethodField()

    class Meta:
        model = Promotion
        fields = (
            "id",
            "name",
            "slug",
            "description",
            "discount_type",
            "value",
            "scope",
            "product",
            "category",
            "brand",
            "seller",
            "target_label",
            "starts_at",
            "ends_at",
            "is_active",
            "priority",
            "created_at",
            "updated_at",
        )
        read_only_fields = (
            "id",
            "target_label",
            "created_at",
            "updated_at",
        )

    def get_target_label(self, obj: Promotion) -> str:
        if obj.scope == Promotion.Scope.ALL:
            return "Entire store"
        if obj.scope == Promotion.Scope.PRODUCT and obj.product:
            return obj.product.name
        if obj.scope == Promotion.Scope.CATEGORY and obj.category:
            return obj.category.name
        if obj.scope == Promotion.Scope.BRAND and obj.brand:
            return obj.brand.name
        if obj.scope == Promotion.Scope.SELLER and obj.seller:
            return obj.seller.email
        return "-"

    def validate(self, attrs):
        instance = self.instance
        scope = attrs.get(
            "scope", instance.scope if instance else Promotion.Scope.ALL
        )
        target = SCOPE_TARGETS.get(scope)

        for field in TARGET_FIELDS:
            if field != target:
                attrs[field] = None
        if target:
            existing = getattr(instance, target, None) if instance else None
            if attrs.get(target, existing) is None:
                raise serializers.ValidationError(
                    {target: "Select a target for this promotion scope."}
                )

        discount_type = attrs.get(
            "discount_type",
            instance.discount_type
            if instance
            else Promotion.DiscountType.PERCENTAGE,
        )
        value = attrs.get("value", instance.value if instance else None)
        if value is not None:
            if value <= 0:
                raise serializers.ValidationError(
                    {"value": "Discount value must be greater than zero."}
                )
            if (
                discount_type == Promotion.DiscountType.PERCENTAGE
                and value > 100
            ):
                raise serializers.ValidationError(
                    {"value": "Percentage discounts cannot exceed 100%."}
                )

        starts = attrs.get(
            "starts_at", instance.starts_at if instance else None
        )
        ends = attrs.get("ends_at", instance.ends_at if instance else None)
        if starts and ends and ends <= starts:
            raise serializers.ValidationError(
                {"ends_at": "End time must be after the start time."}
            )
        return attrs

    def create(self, validated_data):
        return services.create_promotion(**validated_data)

    def update(self, instance, validated_data):
        return services.update_promotion(instance, validated_data)


class CouponSerializer(serializers.ModelSerializer):
    code = serializers.CharField(max_length=64)

    class Meta:
        model = Coupon
        fields = (
            "id",
            "code",
            "description",
            "discount_type",
            "value",
            "currency",
            "min_order_amount",
            "max_discount_amount",
            "starts_at",
            "ends_at",
            "is_active",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("id", "created_at", "updated_at")

    def validate(self, attrs):
        instance = self.instance
        discount_type = attrs.get(
            "discount_type",
            instance.discount_type
            if instance
            else Coupon.DiscountType.PERCENTAGE,
        )
        value = attrs.get("value", instance.value if instance else None)
        if value is not None:
            if value <= 0:
                raise serializers.ValidationError(
                    {"value": "Discount value must be greater than zero."}
                )
            if discount_type == Coupon.DiscountType.PERCENTAGE and value > 100:
                raise serializers.ValidationError(
                    {"value": "Percentage discounts cannot exceed 100%."}
                )

        min_order = attrs.get(
            "min_order_amount",
            instance.min_order_amount if instance else 0,
        )
        if min_order is not None and min_order < 0:
            raise serializers.ValidationError(
                {"min_order_amount": "Minimum order cannot be negative."}
            )

        max_discount = attrs.get(
            "max_discount_amount",
            instance.max_discount_amount if instance else None,
        )
        if max_discount is not None and max_discount <= 0:
            raise serializers.ValidationError(
                {"max_discount_amount": "Maximum discount must be positive."}
            )

        starts = attrs.get(
            "starts_at", instance.starts_at if instance else None
        )
        ends = attrs.get("ends_at", instance.ends_at if instance else None)
        if starts and ends and ends <= starts:
            raise serializers.ValidationError(
                {"ends_at": "End time must be after the start time."}
            )
        return attrs

    def create(self, validated_data):
        return services.create_coupon(**validated_data)

    def update(self, instance, validated_data):
        return services.update_coupon(instance, validated_data)
