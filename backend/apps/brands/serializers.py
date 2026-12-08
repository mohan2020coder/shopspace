"""Serializers for brand endpoints."""
from rest_framework import serializers

from . import services
from .models import Brand


class BrandSerializer(serializers.ModelSerializer):
    class Meta:
        model = Brand
        fields = (
            "id",
            "name",
            "slug",
            "description",
            "logo_url",
            "is_active",
            "created_at",
            "updated_at",
        )
        read_only_fields = fields


class BrandWriteSerializer(serializers.ModelSerializer):
    slug = serializers.SlugField(required=False, allow_blank=True, max_length=170)

    class Meta:
        model = Brand
        fields = ("name", "slug", "description", "logo_url", "is_active")

    def create(self, validated_data):
        return services.create_brand(**validated_data)

    def update(self, instance, validated_data):
        return services.update_brand(instance, validated_data)
