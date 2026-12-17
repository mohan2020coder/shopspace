"""Return request creation and admin/seller decision flow."""
from __future__ import annotations

from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.orders.models import Order
from apps.payments.models import Payment
from apps.payments.providers import get_provider
from apps.payments.services import _mark_order_failed  # internal but keeps behavior consistent

from .models import ReturnRequest

OPEN_STATUSES = {
    ReturnRequest.Status.REQUESTED,
    ReturnRequest.Status.APPROVED,
    ReturnRequest.Status.RECEIVED,
}


def _actor(user):
    return user if getattr(user, "is_authenticated", False) else None


def _can_request(order: Order) -> bool:
    return order.status == Order.Status.DELIVERED and order.payment_status == Order.PaymentStatus.PAID


@transaction.atomic
def create_return_request(*, order: Order, user, data: dict) -> ReturnRequest:
    order = Order.objects.select_for_update().get(pk=order.pk)
    if order.user_id != user.id and not getattr(user, "is_staff", False):
        raise ValidationError({"detail": "You do not have access to this order."})
    if not _can_request(order):
        raise ValidationError({"detail": "Only delivered, paid orders can be returned."})
    if ReturnRequest.objects.select_for_update().filter(order=order, status__in=OPEN_STATUSES).exists():
        raise ValidationError({"detail": "An active return request already exists for this order."})

    return ReturnRequest.objects.create(
        order=order,
        user=order.user,
        reason=data["reason"].strip(),
        details=data.get("details", "").strip(),
        refund_amount=order.total,
        currency=order.currency,
    )


def _paid_payment(order: Order) -> Payment | None:
    return (
        Payment.objects.select_for_update()
        .filter(order=order, status=Payment.Status.PAID)
        .order_by("-paid_at", "-created_at")
        .first()
    )


@transaction.atomic
def update_return_request(*, return_request: ReturnRequest, actor, data: dict) -> ReturnRequest:
    rr = ReturnRequest.objects.select_for_update().select_related("order", "user").get(pk=return_request.pk)
    order = Order.objects.select_for_update().get(pk=rr.order_id)
    new_status = data["status"]

    if new_status not in ReturnRequest.Status.values:
        raise ValidationError({"status": "Unknown return status."})

    allowed = {
        ReturnRequest.Status.REQUESTED: {ReturnRequest.Status.APPROVED, ReturnRequest.Status.REJECTED, ReturnRequest.Status.CANCELLED},
        ReturnRequest.Status.APPROVED: {ReturnRequest.Status.RECEIVED, ReturnRequest.Status.REJECTED, ReturnRequest.Status.CANCELLED},
        ReturnRequest.Status.RECEIVED: {ReturnRequest.Status.REFUNDED, ReturnRequest.Status.REJECTED},
        ReturnRequest.Status.REJECTED: set(),
        ReturnRequest.Status.REFUNDED: set(),
        ReturnRequest.Status.CANCELLED: set(),
    }
    if new_status not in allowed.get(rr.status, set()):
        raise ValidationError({"status": f"Cannot change a {rr.status} return to {new_status}."})

    note = data.get("admin_note")
    if note is not None:
        rr.admin_note = note.strip()[:255]

    now = timezone.now()
    if new_status == ReturnRequest.Status.REFUNDED:
        payment = _paid_payment(order)
        if payment is None:
            raise ValidationError({"detail": "No paid payment was found to refund."})
        provider = get_provider(payment.provider)
        # Sandbox/provider abstraction: if provider supports refund, call it; sandbox just marks refunded.
        if hasattr(provider, "refund"):
            provider.refund(payment)
        payment.status = Payment.Status.REFUNDED
        payment.save(update_fields=("status", "updated_at"))
        order.payment_status = Order.PaymentStatus.REFUNDED
        order.save(update_fields=("payment_status", "updated_at"))
        try:
            from apps.commissions.services import mark_order_commissions_refunded
            mark_order_commissions_refunded(order)
        except Exception:
            pass
        rr.refunded_at = now
        rr.resolved_at = now
    elif new_status in {ReturnRequest.Status.REJECTED, ReturnRequest.Status.CANCELLED}:
        rr.resolved_at = now

    rr.status = new_status
    rr.save()
    return rr
