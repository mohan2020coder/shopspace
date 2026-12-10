"""Automatic product promotions and order-level coupon codes.

Promotions are curated by admins and applied automatically to matching
products. Coupons are also admin-managed but must be explicitly applied to a
cart. Both use decimal money values; pricing helpers live in ``pricing.py``.
"""
from decimal import Decimal

from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models
from django.db.models import F, Q


class Promotion(models.Model):
    class DiscountType(models.TextChoices):
        PERCENTAGE = "percentage", "Percentage"
        FIXED = "fixed", "Fixed amount"

    class Scope(models.TextChoices):
        ALL = "all", "Entire store"
        PRODUCT = "product", "Product"
        CATEGORY = "category", "Category"
        BRAND = "brand", "Brand"
        SELLER = "seller", "Seller"

    name = models.CharField(max_length=150)
    slug = models.SlugField(max_length=170, unique=True, blank=True)
    description = models.TextField(blank=True)
    discount_type = models.CharField(
        max_length=20,
        choices=DiscountType.choices,
        default=DiscountType.PERCENTAGE,
    )
    value = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0.01"))],
    )
    scope = models.CharField(
        max_length=20,
        choices=Scope.choices,
        default=Scope.ALL,
        db_index=True,
    )
    product = models.ForeignKey(
        "catalog.Product",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="promotions",
    )
    category = models.ForeignKey(
        "categories.Category",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="promotions",
    )
    brand = models.ForeignKey(
        "brands.Brand",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="promotions",
    )
    seller = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="promotions",
        limit_choices_to={"role": "seller"},
    )
    starts_at = models.DateTimeField(null=True, blank=True)
    ends_at = models.DateTimeField(null=True, blank=True)
    is_active = models.BooleanField(default=True, db_index=True)
    priority = models.PositiveSmallIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ("-priority", "-created_at", "-id")
        constraints = [
            models.CheckConstraint(
                condition=Q(value__gt=0),
                name="promotion_value_positive",
            ),
            models.CheckConstraint(
                condition=Q(discount_type="fixed") | Q(value__lte=100),
                name="promotion_percentage_lte_100",
            ),
            models.CheckConstraint(
                condition=(
                    Q(starts_at__isnull=True)
                    | Q(ends_at__isnull=True)
                    | Q(ends_at__gt=F("starts_at"))
                ),
                name="promotion_ends_after_starts",
            ),
            models.CheckConstraint(
                condition=(
                    Q(
                        scope="all",
                        product__isnull=True,
                        category__isnull=True,
                        brand__isnull=True,
                        seller__isnull=True,
                    )
                    | Q(
                        scope="product",
                        product__isnull=False,
                        category__isnull=True,
                        brand__isnull=True,
                        seller__isnull=True,
                    )
                    | Q(
                        scope="category",
                        product__isnull=True,
                        category__isnull=False,
                        brand__isnull=True,
                        seller__isnull=True,
                    )
                    | Q(
                        scope="brand",
                        product__isnull=True,
                        category__isnull=True,
                        brand__isnull=False,
                        seller__isnull=True,
                    )
                    | Q(
                        scope="seller",
                        product__isnull=True,
                        category__isnull=True,
                        brand__isnull=True,
                        seller__isnull=False,
                    )
                ),
                name="promotion_scope_target_matches",
            ),
        ]
        indexes = [
            models.Index(fields=("is_active", "starts_at", "ends_at")),
            models.Index(fields=("scope", "is_active")),
        ]

    def __str__(self) -> str:
        return self.name

    def matches(self, product) -> bool:
        if self.scope == self.Scope.ALL:
            return True
        if self.scope == self.Scope.PRODUCT:
            return self.product_id == product.pk
        if self.scope == self.Scope.CATEGORY:
            return self.category_id == product.category_id
        if self.scope == self.Scope.BRAND:
            return self.brand_id is not None and self.brand_id == product.brand_id
        if self.scope == self.Scope.SELLER:
            return self.seller_id is not None and self.seller_id == product.seller_id
        return False


class Coupon(models.Model):
    class DiscountType(models.TextChoices):
        PERCENTAGE = "percentage", "Percentage"
        FIXED = "fixed", "Fixed amount"

    code = models.CharField(max_length=64, unique=True)
    description = models.CharField(max_length=255, blank=True)
    discount_type = models.CharField(
        max_length=20,
        choices=DiscountType.choices,
        default=DiscountType.PERCENTAGE,
    )
    value = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0.01"))],
    )
    currency = models.CharField(max_length=3, default="INR")
    min_order_amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal("0.00"),
        validators=[MinValueValidator(Decimal("0.00"))],
    )
    max_discount_amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(Decimal("0.01"))],
    )
    starts_at = models.DateTimeField(null=True, blank=True)
    ends_at = models.DateTimeField(null=True, blank=True)
    is_active = models.BooleanField(default=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ("-created_at", "-id")
        constraints = [
            models.CheckConstraint(
                condition=Q(value__gt=0),
                name="coupon_value_positive",
            ),
            models.CheckConstraint(
                condition=Q(discount_type="fixed") | Q(value__lte=100),
                name="coupon_percentage_lte_100",
            ),
            models.CheckConstraint(
                condition=Q(min_order_amount__gte=0),
                name="coupon_min_order_gte_0",
            ),
            models.CheckConstraint(
                condition=Q(max_discount_amount__isnull=True)
                | Q(max_discount_amount__gt=0),
                name="coupon_max_discount_positive",
            ),
            models.CheckConstraint(
                condition=(
                    Q(starts_at__isnull=True)
                    | Q(ends_at__isnull=True)
                    | Q(ends_at__gt=F("starts_at"))
                ),
                name="coupon_ends_after_starts",
            ),
        ]

    def __str__(self) -> str:
        return self.code

    def save(self, *args, **kwargs):
        if self.code:
            self.code = self.code.strip().upper()
        if self.currency:
            self.currency = self.currency.strip().upper()
        return super().save(*args, **kwargs)
