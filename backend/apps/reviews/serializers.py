from rest_framework import serializers

from .models import Review


class ReviewSerializer(serializers.ModelSerializer):
    user_name = serializers.SerializerMethodField()
    product_slug = serializers.CharField(source="product.slug", read_only=True)
    product_name = serializers.CharField(source="product.name", read_only=True)

    class Meta:
        model = Review
        fields = (
            "id",
            "product_slug",
            "product_name",
            "rating",
            "title",
            "comment",
            "is_verified_purchase",
            "is_approved",
            "user_name",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("id", "product_slug", "product_name", "is_verified_purchase", "user_name", "created_at", "updated_at")

    def get_user_name(self, obj):
        name = getattr(obj.user, "full_name", "") or ""
        if name:
            return name
        email = obj.user.email or ""
        return email.split("@")[0]


class ReviewWriteSerializer(serializers.Serializer):
    rating = serializers.IntegerField(min_value=1, max_value=5)
    title = serializers.CharField(max_length=120, required=False, allow_blank=True, default="")
    comment = serializers.CharField(required=False, allow_blank=True, default="")
