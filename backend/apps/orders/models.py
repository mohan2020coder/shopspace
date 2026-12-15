"""Customer orders and immutable line-item snapshots.

Checkout converts the cart's inventory reservations into a sale, then copies
prices, product names and seller details onto order lines so later catalog
changes never rewrite history.
"""
from django.conf import settings
from django.db import models
from django.db.models import F, Q


class Order(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        CONFIRMED = "confirmed", "Confirmed"
        PROCESSING = "processing", "Processing"
        SHIPPED = "shipped", "Shipped"
        DELIVERED = "delivered", "Delivered"
        CANCELLED = "cancelled", "Cancelled"

    class PaymentStatus(models.TextChoices):
        UNPAID = "unpaid", "Unpaid"
        PENDING = "pending", "Pending"
        PAID = "paid", "Paid"
        FAILED = "failed", "Failed"
        REFUNDED = "refunded", "Refunded"

    number = models.CharField(max_length=24, unique=True, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="orders",
    )
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING,
        db_index=True,
    )
    currency = models.CharField(max_length=3, default="INR")
    subtotal = models.DecimalField(max_digits=12, decimal_places=2)
    discount_total = models.DecimalField(
        max_digits=12, decimal_places=2, default=0
    )
    coupon_code = models.CharField(max_length=64, blank=True)
    coupon_discount = models.DecimalField(
        max_digits=12, decimal_places=2, default=0
    )
    shipping_total = models.DecimalField(
        max_digits=12, decimal_places=2, default=0
    )
    total = models.DecimalField(max_digits=12, decimal_places=2)
    shipping_method_code = models.CharField(max_length=50, blank=True)
    shipping_method_name = models.CharField(max_length=100, blank=True)
    shipping_rate = models.DecimalField(
        max_digits=12, decimal_places=2, default=0
    )
    payment_status = models.CharField(
        max_length=20,
        choices=PaymentStatus.choices,
        default=PaymentStatus.UNPAID,
        db_index=True,
    )
    paid_at = models.DateTimeField(null=True, blank=True)

    shipping_name = models.CharField(max_length=150)
    shipping_phone = models.CharField(max_length=32)
    shipping_address1 = models.CharField(max_length=255)
    shipping_address2 = models.CharField(max_length=255, blank=True)
    shipping_city = models.CharField(max_length=100)
    shipping_state = models.CharField(max_length=100)
    shipping_postal_code = models.CharField(max_length=20)
    shipping_country = models.CharField(max_length=100, default="India")
    customer_note = models.TextField(blank=True)

    placed_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    delivered_at = models.DateTimeField(null=True, blank=True)
    cancelled_at = models.DateTimeField(null=True, blank=True)
    cancelled_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="cancelled_orders",
    )
    cancellation_reason = models.CharField(max_length=255, blank=True)

    class Meta:
        ordering = ("-placed_at", "-id")
        constraints = [
            models.CheckConstraint(
                condition=Q(subtotal__gte=0),
                name="order_subtotal_gte_0",
            ),
            models.CheckConstraint(
                condition=Q(discount_total__gte=0),
                name="order_discount_total_gte_0",
            ),
            models.CheckConstraint(
                condition=Q(coupon_discount__gte=0),
                name="order_coupon_discount_gte_0",
            ),
            models.CheckConstraint(
                condition=Q(shipping_total__gte=0),
                name="order_shipping_total_gte_0",
            ),
            models.CheckConstraint(
                condition=Q(total__gte=0),
                name="order_total_gte_0",
            ),
            models.CheckConstraint(
                condition=Q(coupon_discount__lte=F("discount_total")),
                name="order_coupon_discount_lte_discount_total",
            ),
        ]
        indexes = [
            models.Index(fields=("user", "-placed_at")),
            models.Index(fields=("status", "-placed_at")),
            models.Index(fields=("payment_status", "-placed_at")),
        ]

    def __str__(self) -> str:
        return self.number


class OrderItem(models.Model):
    order = models.ForeignKey(
        Order,
        on_delete=models.CASCADE,
        related_name="items",
    )
    product = models.ForeignKey(
        "catalog.Product",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="order_items",
    )
    seller = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="sold_order_items",
    )
    product_name = models.CharField(max_length=200)
    product_slug = models.SlugField(max_length=220)
    sku = models.CharField(max_length=64, blank=True)
    seller_name = models.CharField(max_length=150, blank=True)
    image_url = models.URLField(blank=True)
    currency = models.CharField(max_length=3, default="INR")
    base_unit_price = models.DecimalField(max_digits=12, decimal_places=2)
    unit_price = models.DecimalField(max_digits=12, decimal_places=2)
    quantity = models.PositiveIntegerField()
    line_subtotal = models.DecimalField(max_digits=12, decimal_places=2)
    discount_amount = models.DecimalField(
        max_digits=12, decimal_places=2, default=0
    )
    line_total = models.DecimalField(max_digits=12, decimal_places=2)
    promotion_name = models.CharField(max_length=150, blank=True)
    stock_quantity = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ("id",)
        constraints = [
            models.CheckConstraint(
                condition=Q(quantity__gte=1),
                name="order_item_quantity_gte_1",
            ),
            models.CheckConstraint(
                condition=Q(base_unit_price__gte=0),
                name="order_item_base_price_gte_0",
            ),
            models.CheckConstraint(
                condition=Q(unit_price__gte=0),
                name="order_item_unit_price_gte_0",
            ),
            models.CheckConstraint(
                condition=Q(line_subtotal__gte=0),
                name="order_item_line_subtotal_gte_0",
            ),
            models.CheckConstraint(
                condition=Q(discount_amount__gte=0),
                name="order_item_discount_gte_0",
            ),
            models.CheckConstraint(
                condition=Q(line_total__gte=0),
                name="order_item_line_total_gte_0",
            ),
        ]
        indexes = [
            models.Index(fields=("order", "id")),
            models.Index(fields=("seller", "-created_at")),
            models.Index(fields=("product", "-created_at")),
        ]

    def __str__(self) -> str:
        return f"{self.product_name} x{self.quantity}"
