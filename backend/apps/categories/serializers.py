"""Serializers for category endpoints."""
from rest_framework import serializers

from . import services
from .models import Category


class CategorySerializer(serializers.ModelSerializer):
    parent = serializers.SlugRelatedField(slug_field="slug", read_only=True)
    children_count = serializers.SerializerMethodField()

    class Meta:
        model = Category
        fields = (
            "id",
            "name",
            "slug",
            "description",
            "image_url",
            "parent",
            "is_active",
            "ordering",
            "commission_rate",
            "children_count",
            "created_at",
            "updated_at",
        )
        read_only_fields = fields

    def get_children_count(self, obj: Category) -> int:
        annotated = getattr(obj, "children_count", None)
        return annotated if annotated is not None else obj.children.count()


class CategoryTreeSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    name = serializers.CharField()
    slug = serializers.SlugField()
    is_active = serializers.BooleanField()
    children = serializers.SerializerMethodField()

    def get_children(self, obj: dict) -> list:
        return CategoryTreeSerializer(
            obj.get("children", []), many=True, context=self.context
        ).data


class CategoryWriteSerializer(serializers.ModelSerializer):
    parent = serializers.SlugRelatedField(
        slug_field="slug",
        queryset=Category.objects.all(),
        required=False,
        allow_null=True,
    )
    slug = serializers.SlugField(required=False, allow_blank=True, max_length=170)

    class Meta:
        model = Category
        fields = (
            "name",
            "slug",
            "description",
            "image_url",
            "parent",
            "is_active",
            "ordering",
            "commission_rate",
        )

    def create(self, validated_data):
        return services.create_category(**validated_data)

    def update(self, instance, validated_data):
        return services.update_category(instance, validated_data)
