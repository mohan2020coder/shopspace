"""Payment creation, sandbox completion and signed webhook processing."""
from __future__ import annotations

import logging
from decimal import Decimal

from django.conf import settings
from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.orders.models import Order

from .models import Payment, PaymentEvent
from .providers import (
    InvalidSignature,
    PaymentProviderError,
    SandboxProvider,
    get_provider,
)

logger = logging.getLogger(__name__)

PAYABLE_ORDER_STATUSES = {
    Order.Status.PENDING,
    Order.Status.CONFIRMED,
}


def _mark_order_paid(order: Order, paid_at) -> None:
    order.payment_status = Order.PaymentStatus.PAID
    order.paid_at = paid_at
    update_fields = ["payment_status", "paid_at", "updated_at"]
    if order.status == Order.Status.PENDING:
        order.status = Order.Status.CONFIRMED
        update_fields.append("status")
    order.save(update_fields=update_fields)
    try:
        from apps.commissions.services import ensure_commissions_for_paid_order
        ensure_commissions_for_paid_order(order)
    except Exception:
        logger.exception("Failed to create commission records for order %s", order.pk)


def _mark_order_failed(order: Order) -> None:
    if order.payment_status == Order.PaymentStatus.PAID:
        return
    order.payment_status = Order.PaymentStatus.FAILED
    order.save(update_fields=("payment_status", "updated_at"))


@transaction.atomic
def create_payment(order: Order) -> Payment:
    order = Order.objects.select_for_update().get(pk=order.pk)

    if order.status not in PAYABLE_ORDER_STATUSES:
        current = Order.Status(order.status).label.lower()
        raise ValidationError(
            {"detail": f"A {current} order cannot be paid online."}
        )
    if order.payment_status == Order.PaymentStatus.PAID:
        raise ValidationError({"detail": "This order is already paid."})

    provider = get_provider()
    existing = (
        Payment.objects.select_for_update()
        .filter(
            order=order,
            provider=provider.name,
            status=Payment.Status.CREATED,
        )
        .order_by("-created_at")
        .first()
    )
    if existing is not None:
        return existing

    if order.total <= Decimal("0.00"):
        now = timezone.now()
        payment = Payment.objects.create(
            order=order,
            provider=provider.name,
            provider_order_id=f"free_{order.number}",
            provider_payment_id=f"free_{order.number}",
            amount=order.total,
            currency=order.currency,
            status=Payment.Status.PAID,
            method="free",
            checkout_payload={"provider": "none"},
            paid_at=now,
        )
        _mark_order_paid(order, now)
        return payment

    payment = Payment.objects.create(
        order=order,
        provider=provider.name,
        amount=order.total,
        currency=order.currency,
        status=Payment.Status.CREATED,
    )
    intent = provider.create_intent(payment)
    payment.provider_order_id = intent.provider_order_id
    payment.checkout_payload = intent.checkout
    payment.save(
        update_fields=(
            "provider_order_id",
            "checkout_payload",
            "updated_at",
        )
    )

    if order.payment_status != Order.PaymentStatus.PENDING:
        order.payment_status = Order.PaymentStatus.PENDING
        order.save(update_fields=("payment_status", "updated_at"))

    return payment


@transaction.atomic
def process_webhook(
    provider_name: str,
    body: bytes,
    signature: str,
) -> tuple[PaymentEvent, bool]:
    provider = get_provider(provider_name)
    provider.verify(body, signature)
    event = provider.parse_webhook(body)

    record, created = PaymentEvent.objects.get_or_create(
        provider=provider.name,
        event_id=event.event_id,
        defaults={
            "event_type": event.event_type,
            "payload": event.payload,
        },
    )
    if not created:
        return record, False

    record.processed_at = timezone.now()

    if event.outcome == "ignored":
        record.status = PaymentEvent.Status.IGNORED
        record.save(
            update_fields=("processed_at", "status")
        )
        return record, True

    payment = (
        Payment.objects.select_for_update()
        .select_related("order")
        .filter(
            provider=provider.name,
            provider_order_id=event.provider_order_id,
        )
        .first()
    )
    if payment is None:
        record.status = PaymentEvent.Status.IGNORED
        record.save(update_fields=("processed_at", "status"))
        return record, True

    record.payment = payment
    if (
        payment.amount != event.amount
        or payment.currency != event.currency
    ):
        logger.warning(
            "Ignoring payment webhook with amount/currency mismatch: %s",
            event.event_id,
        )
        record.status = PaymentEvent.Status.IGNORED
        record.save(
            update_fields=("payment", "processed_at", "status")
        )
        return record, True

    now = timezone.now()
    order = Order.objects.select_for_update().get(pk=payment.order_id)

    if event.outcome == "paid":
        if payment.status != Payment.Status.PAID:
            payment.status = Payment.Status.PAID
            payment.provider_payment_id = event.provider_payment_id
            payment.method = event.method
            payment.failure_code = ""
            payment.failure_message = ""
            payment.paid_at = now
            payment.failed_at = None
            payment.save(
                update_fields=(
                    "status",
                    "provider_payment_id",
                    "method",
                    "failure_code",
                    "failure_message",
                    "paid_at",
                    "failed_at",
                    "updated_at",
                )
            )
            _mark_order_paid(order, now)
    elif event.outcome == "failed":
        if payment.status not in {
            Payment.Status.PAID,
            Payment.Status.REFUNDED,
        }:
            payment.status = Payment.Status.FAILED
            payment.provider_payment_id = event.provider_payment_id
            payment.method = event.method
            payment.failure_code = event.failure_code
            payment.failure_message = event.failure_message
            payment.failed_at = now
            payment.save(
                update_fields=(
                    "status",
                    "provider_payment_id",
                    "method",
                    "failure_code",
                    "failure_message",
                    "failed_at",
                    "updated_at",
                )
            )
            _mark_order_failed(order)

    record.status = PaymentEvent.Status.PROCESSED
    record.save(
        update_fields=("payment", "processed_at", "status")
    )
    return record, True


@transaction.atomic
def simulate_payment(payment: Payment, outcome: str) -> Payment:
    if not settings.PAYMENT_SANDBOX_ENABLED:
        raise ValidationError(
            {"detail": "Sandbox payments are disabled."}
        )
    if payment.provider != SandboxProvider.name:
        raise ValidationError(
            {"detail": "This payment is not using the sandbox provider."}
        )

    payment = (
        Payment.objects.select_for_update()
        .select_related("order")
        .get(pk=payment.pk)
    )
    if payment.status == Payment.Status.PAID:
        return payment
    if payment.status == Payment.Status.CANCELLED:
        raise ValidationError(
            {"detail": "This payment attempt is cancelled."}
        )

    provider = get_provider(SandboxProvider.name)
    body = provider.build_event(payment, outcome)
    try:
        process_webhook(provider.name, body, provider.sign(body))
    except (InvalidSignature, PaymentProviderError) as exc:
        raise ValidationError({"detail": str(exc)}) from exc

    payment.refresh_from_db()
    return payment
