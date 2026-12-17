"""Serializers for seller profile endpoints."""
from django.contrib.auth import get_user_model
from rest_framework import serializers

from . import services
from .models import SellerProfile

User = get_user_model()

STORE_WRITE_FIELDS = (
    "store_name",
    "slug",
    "tagline",
    "description",
    "logo_url",
    "support_email",
    "phone",
)


class SellerUserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ("id", "email", "first_name", "last_name")


class SellerProfileSerializer(serializers.ModelSerializer):
    user = SellerUserSerializer(read_only=True)
    products_count = serializers.SerializerMethodField()

    class Meta:
        model = SellerProfile
        fields = (
            "id",
            "store_name",
            "slug",
            "tagline",
            "description",
            "logo_url",
            "support_email",
            "phone",
            "commission_rate",
            "status",
            "approved_at",
            "products_count",
            "user",
            "created_at",
            "updated_at",
        )
        read_only_fields = fields

    def get_products_count(self, obj: SellerProfile) -> int:
        annotated = getattr(obj, "products_count", None)
        return annotated if annotated is not None else obj.user.products.count()


class SellerApplySerializer(serializers.ModelSerializer):
    slug = serializers.SlugField(required=False, allow_blank=True, max_length=170)

    class Meta:
        model = SellerProfile
        fields = STORE_WRITE_FIELDS
        validators = []
        extra_kwargs = {
            "tagline": {"required": False},
            "description": {"required": False},
            "logo_url": {"required": False},
            "support_email": {"required": False},
            "phone": {"required": False},
        }

    def create(self, validated_data):
        return services.apply_as_seller(
            self.context["request"].user, validated_data
        )


class SellerSelfUpdateSerializer(serializers.ModelSerializer):
    slug = serializers.SlugField(required=False, allow_blank=True, max_length=170)

    class Meta:
        model = SellerProfile
        fields = STORE_WRITE_FIELDS
        validators = []
        extra_kwargs = {
            "store_name": {"required": False},
            "tagline": {"required": False},
            "description": {"required": False},
            "logo_url": {"required": False},
            "support_email": {"required": False},
            "phone": {"required": False},
        }

    def update(self, instance, validated_data):
        return services.update_store(instance, validated_data)


class SellerAdminUpdateSerializer(SellerSelfUpdateSerializer):
    class Meta(SellerSelfUpdateSerializer.Meta):
        fields = STORE_WRITE_FIELDS + ("status", "commission_rate")
        extra_kwargs = {
            **SellerSelfUpdateSerializer.Meta.extra_kwargs,
            "status": {"required": False},
            "commission_rate": {"required": False},
        }

    def update(self, instance, validated_data):
        return services.admin_update(instance, validated_data)
