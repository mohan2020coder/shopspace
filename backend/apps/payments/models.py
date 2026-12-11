"""Payment attempts and provider webhook events."""
import uuid

from django.db import models
from django.db.models import Q


def generate_reference() -> str:
    return f"PAY-{uuid.uuid4().hex[:14].upper()}"


class Payment(models.Model):
    class Status(models.TextChoices):
        CREATED = "created", "Created"
        PAID = "paid", "Paid"
        FAILED = "failed", "Failed"
        CANCELLED = "cancelled", "Cancelled"
        REFUNDED = "refunded", "Refunded"

    reference = models.CharField(
        max_length=32,
        unique=True,
        editable=False,
        default=generate_reference,
    )
    order = models.ForeignKey(
        "orders.Order",
        on_delete=models.CASCADE,
        related_name="payments",
    )
    provider = models.CharField(max_length=32, default="sandbox", db_index=True)
    provider_order_id = models.CharField(
        max_length=128, blank=True, db_index=True
    )
    provider_payment_id = models.CharField(
        max_length=128, blank=True, db_index=True
    )
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    currency = models.CharField(max_length=3)
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.CREATED,
        db_index=True,
    )
    method = models.CharField(max_length=32, blank=True)
    failure_code = models.CharField(max_length=64, blank=True)
    failure_message = models.CharField(max_length=255, blank=True)
    checkout_payload = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    paid_at = models.DateTimeField(null=True, blank=True)
    failed_at = models.DateTimeField(null=True, blank=True)
    cancelled_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ("-created_at", "-id")
        constraints = [
            models.CheckConstraint(
                condition=Q(amount__gte=0),
                name="payment_amount_gte_0",
            ),
        ]
        indexes = [
            models.Index(fields=("order", "-created_at")),
            models.Index(fields=("status", "-created_at")),
            models.Index(fields=("provider", "provider_order_id")),
        ]

    def __str__(self) -> str:
        return f"{self.reference} ({self.status})"


class PaymentEvent(models.Model):
    class Status(models.TextChoices):
        PROCESSED = "processed", "Processed"
        IGNORED = "ignored", "Ignored"

    provider = models.CharField(max_length=32)
    event_id = models.CharField(max_length=128)
    event_type = models.CharField(max_length=64, blank=True)
    payment = models.ForeignKey(
        Payment,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="events",
    )
    payload = models.JSONField(default=dict, blank=True)
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PROCESSED,
    )
    created_at = models.DateTimeField(auto_now_add=True)
    processed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ("-created_at", "-id")
        constraints = [
            models.UniqueConstraint(
                fields=("provider", "event_id"),
                name="payment_event_provider_event_unique",
            ),
        ]
        indexes = [
            models.Index(fields=("provider", "-created_at")),
        ]

    def __str__(self) -> str:
        return f"{self.provider}:{self.event_id}"
