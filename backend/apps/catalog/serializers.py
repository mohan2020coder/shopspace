"""Serializers for product endpoints."""
from django.contrib.auth import get_user_model
from rest_framework import serializers

from apps.brands.models import Brand
from apps.categories.models import Category
from apps.common.roles import user_is_admin
from apps.promotions.pricing import active_promotions, product_pricing

from . import services
from .models import Product, ProductImage

User = get_user_model()


class CategoryMiniSerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ("id", "name", "slug")


class BrandMiniSerializer(serializers.ModelSerializer):
    class Meta:
        model = Brand
        fields = ("id", "name", "slug")


class ProductImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductImage
        fields = (
            "id",
            "image_url",
            "alt_text",
            "is_primary",
            "ordering",
        )
        read_only_fields = fields


class ProductImageWriteSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductImage
        fields = ("image_url", "alt_text", "is_primary", "ordering")
        extra_kwargs = {
            "alt_text": {"required": False},
            "is_primary": {"required": False},
            "ordering": {"required": False},
        }


class ProductListSerializer(serializers.ModelSerializer):
    category = CategoryMiniSerializer(read_only=True)
    brand = BrandMiniSerializer(read_only=True)
    seller_email = serializers.EmailField(source="seller.email", read_only=True)
    primary_image = serializers.SerializerMethodField()
    stock_status = serializers.SerializerMethodField()
    available_quantity = serializers.SerializerMethodField()
    effective_price = serializers.SerializerMethodField()
    discount_amount = serializers.SerializerMethodField()
    discount_percent = serializers.SerializerMethodField()
    promotion = serializers.SerializerMethodField()
    rating_average = serializers.SerializerMethodField()
    rating_count = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = (
            "id",
            "name",
            "slug",
            "sku",
            "price",
            "compare_at_price",
            "effective_price",
            "discount_amount",
            "discount_percent",
            "promotion",
            "currency",
            "status",
            "is_featured",
            "category",
            "brand",
            "seller_email",
            "primary_image",
            "stock_status",
            "available_quantity",
            "rating_average",
            "rating_count",
            "commission_rate",
            "created_at",
        )
        read_only_fields = fields

    def _inventory(self, obj: Product):
        return getattr(obj, "inventory", None)

    def _promotions(self):
        if not hasattr(self, "_active_promotion_list"):
            cached = self.context.get("active_promotions")
            self._active_promotion_list = (
                cached if cached is not None else active_promotions()
            )
        return self._active_promotion_list

    def _pricing(self, obj: Product) -> dict:
        if not hasattr(self, "_pricing_by_product"):
            self._pricing_by_product: dict[int, dict] = {}
        if obj.pk not in self._pricing_by_product:
            self._pricing_by_product[obj.pk] = product_pricing(
                obj, self._promotions()
            )
        return self._pricing_by_product[obj.pk]

    def get_effective_price(self, obj: Product) -> str:
        return format(self._pricing(obj)["effective_price"], ".2f")

    def get_discount_amount(self, obj: Product) -> str:
        return format(self._pricing(obj)["discount_amount"], ".2f")

    def get_discount_percent(self, obj: Product) -> int:
        return self._pricing(obj)["discount_percent"]

    def get_promotion(self, obj: Product) -> dict | None:
        return self._pricing(obj)["promotion"]

    def get_stock_status(self, obj: Product) -> str:
        inventory = self._inventory(obj)
        return inventory.stock_status if inventory else "out_of_stock"

    def get_available_quantity(self, obj: Product) -> int:
        inventory = self._inventory(obj)
        return inventory.available_quantity if inventory else 0

    def get_rating_average(self, obj: Product):
        avg = getattr(obj, "rating_average_annotated", None)
        return round(float(avg), 2) if avg is not None else None

    def get_rating_count(self, obj: Product) -> int:
        return int(getattr(obj, "rating_count_annotated", 0) or 0)

    def get_primary_image(self, obj: Product):
        images = list(obj.images.all())
        if not images:
            return None
        for image in images:
            if image.is_primary:
                return ProductImageSerializer(image).data
        return ProductImageSerializer(images[0]).data


class ProductDetailSerializer(ProductListSerializer):
    images = ProductImageSerializer(many=True, read_only=True)
    seller = serializers.SerializerMethodField()

    class Meta(ProductListSerializer.Meta):
        fields = ProductListSerializer.Meta.fields + (
            "short_description",
            "description",
            "images",
            "seller",
            "updated_at",
        )

    def get_seller(self, obj: Product) -> dict:
        profile = getattr(obj.seller, "seller_profile", None)
        return {
            "id": obj.seller_id,
            "email": obj.seller.email,
            "store_name": getattr(profile, "store_name", None),
            "store_slug": getattr(profile, "slug", None),
        }


class ProductWriteSerializer(serializers.ModelSerializer):
    seller = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.filter(role="seller"),
        required=False,
    )
    category = serializers.SlugRelatedField(
        slug_field="slug", queryset=Category.objects.all()
    )
    brand = serializers.SlugRelatedField(
        slug_field="slug",
        queryset=Brand.objects.all(),
        required=False,
        allow_null=True,
    )
    slug = serializers.SlugField(required=False, allow_blank=True, max_length=220)
    images = ProductImageWriteSerializer(many=True, required=False)

    class Meta:
        model = Product
        fields = (
            "seller",
            "category",
            "brand",
            "name",
            "slug",
            "sku",
            "short_description",
            "description",
            "price",
            "compare_at_price",
            "currency",
            "status",
            "is_featured",
            "commission_rate",
            "images",
        )
        validators = []
        extra_kwargs = {
            "short_description": {"required": False},
            "description": {"required": False},
            "compare_at_price": {"required": False, "allow_null": True},
            "currency": {"required": False},
            "is_featured": {"required": False},
        }

    def validate(self, attrs):
        request = self.context.get("request")
        user = getattr(request, "user", None)

        if user_is_admin(user):
            if self.instance is None and not attrs.get("seller"):
                raise serializers.ValidationError(
                    {"seller": "Seller is required."}
                )
        elif (
            getattr(user, "is_authenticated", False)
            and getattr(user, "role", None) == "seller"
        ):
            # Sellers can only publish under their own account.
            attrs["seller"] = (
                self.instance.seller if self.instance is not None else user
            )
            # Featuring and commission are curated by admins.
            attrs.pop("commission_rate", None)
            if self.instance is None:
                attrs["is_featured"] = False
            else:
                attrs.pop("is_featured", None)
            # Sellers submit products for admin review; only admins can publish/reject.
            requested_status = attrs.get("status")
            allowed = {Product.Status.DRAFT, Product.Status.PENDING, Product.Status.ARCHIVED}
            if requested_status in {Product.Status.ACTIVE, Product.Status.REJECTED}:
                raise serializers.ValidationError({"status": "Sellers can save drafts or submit products for review. Only admins can publish or reject products."})
            if requested_status is not None and requested_status not in allowed:
                raise serializers.ValidationError({"status": "Invalid status."})
            if self.instance is None and requested_status is None:
                attrs["status"] = Product.Status.DRAFT
            # If seller edits a live/pending-reviewed product without explicitly archiving/drafting, keep review flow explicit.
            if self.instance is not None and self.instance.status == Product.Status.ACTIVE and requested_status not in {Product.Status.ARCHIVED, Product.Status.DRAFT}:
                # Any seller edit to an active product requires re-approval.
                attrs["status"] = Product.Status.PENDING
        elif self.instance is None and not attrs.get("seller"):
            raise serializers.ValidationError({"seller": "Seller is required."})

        price = attrs.get("price", getattr(self.instance, "price", None))
        if price is not None and price <= 0:
            raise serializers.ValidationError(
                {"price": "Price must be greater than zero."}
            )
        compare_at = attrs.get(
            "compare_at_price", getattr(self.instance, "compare_at_price", None)
        )
        if compare_at is not None and price is not None and compare_at < price:
            raise serializers.ValidationError(
                {
                    "compare_at_price": (
                        "Compare-at price must be greater than or equal to the "
                        "price."
                    )
                }
            )
        return attrs

    def create(self, validated_data):
        return services.create_product(**validated_data)

    def update(self, instance, validated_data):
        return services.update_product(instance, validated_data)
