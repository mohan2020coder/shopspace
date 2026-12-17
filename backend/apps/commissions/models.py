"""Marketplace commission records and seller settlements."""
from django.conf import settings
from django.db import models
from django.db.models import Q


class Settlement(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        PAID = "paid", "Paid"
        CANCELLED = "cancelled", "Cancelled"

    seller = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="settlements",
    )
    reference = models.CharField(max_length=32, unique=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING, db_index=True)
    currency = models.CharField(max_length=3, default="INR")
    gross_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    commission_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    seller_earning = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    note = models.CharField(max_length=255, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    paid_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ("-created_at", "-id")
        indexes = [models.Index(fields=("seller", "-created_at")), models.Index(fields=("status", "-created_at"))]

    def __str__(self) -> str:
        return f"{self.reference} ({self.status})"


class CommissionRecord(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"      # earned, not settled
        SETTLED = "settled", "Settled"      # included in paid settlement
        REFUNDED = "refunded", "Refunded"   # order refunded

    order = models.ForeignKey("orders.Order", on_delete=models.CASCADE, related_name="commission_records")
    order_item = models.OneToOneField("orders.OrderItem", on_delete=models.CASCADE, related_name="commission_record")
    seller = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="commission_records")
    settlement = models.ForeignKey(Settlement, on_delete=models.SET_NULL, null=True, blank=True, related_name="records")
    currency = models.CharField(max_length=3, default="INR")
    gross_amount = models.DecimalField(max_digits=12, decimal_places=2)
    commission_rate = models.DecimalField(max_digits=5, decimal_places=2)  # percent
    commission_amount = models.DecimalField(max_digits=12, decimal_places=2)
    seller_earning = models.DecimalField(max_digits=12, decimal_places=2)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ("-created_at", "-id")
        constraints = [
            models.CheckConstraint(condition=Q(gross_amount__gte=0), name="commission_gross_gte_0"),
            models.CheckConstraint(condition=Q(commission_amount__gte=0), name="commission_amount_gte_0"),
            models.CheckConstraint(condition=Q(seller_earning__gte=0), name="commission_earning_gte_0"),
        ]
        indexes = [
            models.Index(fields=("seller", "-created_at")),
            models.Index(fields=("order", "-created_at")),
            models.Index(fields=("status", "-created_at")),
        ]

    def __str__(self) -> str:
        return f"Commission #{self.pk} order={self.order_id} seller={self.seller_id}"
