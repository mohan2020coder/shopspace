"""Shipping quotes, shipment creation and delivery tracking."""
from __future__ import annotations

from dataclasses import dataclass
from decimal import Decimal

from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.promotions.pricing import money

from .models import Shipment, ShipmentEvent, ShippingMethod


@dataclass(frozen=True)
class ShippingQuote:
    method: ShippingMethod | None
    rate: Decimal
    currency: str


def quote_shipping(
    currency: str,
    subtotal: Decimal,
    method_code: str | None = None,
) -> ShippingQuote:
    currency = (currency or "INR").upper()
    methods = ShippingMethod.objects.filter(
        is_active=True,
        currency__iexact=currency,
    )
    if method_code:
        method = methods.filter(code=method_code).first()
        if method is None:
            raise ValidationError(
                {
                    "shipping_method": (
                        "This shipping method is not available for your "
                        "cart currency."
                    )
                }
            )
    else:
        method = methods.first()

    if method is None:
        return ShippingQuote(
            method=None,
            rate=money(0),
            currency=currency,
        )
    return ShippingQuote(
        method=method,
        rate=money(method.rate_for(subtotal)),
        currency=currency,
    )


def _record_event(
    shipment: Shipment,
    *,
    status: str,
    user=None,
    description: str = "",
    location: str = "",
) -> ShipmentEvent:
    return ShipmentEvent.objects.create(
        shipment=shipment,
        status=status,
        description=description[:255],
        location=location[:150],
        created_by=user if getattr(user, "is_authenticated", False) else None,
    )


def _shipment_defaults(order, data: dict) -> dict:
    now = timezone.now()
    return {
        "carrier": (data.get("carrier") or "")[:100],
        "tracking_number": (data.get("tracking_number") or "")[:100],
        "tracking_url": data.get("tracking_url") or "",
        "estimated_delivery_date": data.get("estimated_delivery_date"),
        "status": Shipment.Status.IN_TRANSIT,
        "shipped_at": now,
    }


@transaction.atomic
def apply_order_status(
    order,
    new_status: str,
    *,
    user=None,
    shipment_data: dict | None = None,
) -> Shipment | None:
    """Create or advance tracking when an order becomes shipped or delivered."""
    if new_status not in {"shipped", "delivered"}:
        return None

    data = shipment_data or {}
    now = timezone.now()
    shipment = (
        Shipment.objects.select_for_update()
        .filter(order=order)
        .first()
    )

    if new_status == "shipped":
        if shipment is None:
            shipment = Shipment.objects.create(
                order=order,
                **_shipment_defaults(order, data),
            )
            _record_event(
                shipment,
                status=Shipment.Status.IN_TRANSIT,
                user=user,
                description=(
                    data.get("description") or "Shipment handed to carrier."
                ),
                location=data.get("location", ""),
            )
            return shipment

        changed = shipment.status != Shipment.Status.IN_TRANSIT
        for field in (
            "carrier",
            "tracking_number",
            "tracking_url",
            "estimated_delivery_date",
        ):
            if field in data and data[field] is not None:
                setattr(shipment, field, data[field])
        shipment.status = Shipment.Status.IN_TRANSIT
        if shipment.shipped_at is None:
            shipment.shipped_at = now
        shipment.save()
        if changed or data.get("description") or data.get("location"):
            _record_event(
                shipment,
                status=Shipment.Status.IN_TRANSIT,
                user=user,
                description=data.get("description") or "Shipment is in transit.",
                location=data.get("location", ""),
            )
        return shipment

    if shipment is None:
        shipment = Shipment.objects.create(
            order=order,
            **_shipment_defaults(order, data),
        )
    for field in (
        "carrier",
        "tracking_number",
        "tracking_url",
        "estimated_delivery_date",
    ):
        if field in data and data[field] is not None:
            setattr(shipment, field, data[field])
    shipment.status = Shipment.Status.DELIVERED
    shipment.delivered_at = now
    if shipment.shipped_at is None:
        shipment.shipped_at = now
    shipment.save()
    _record_event(
        shipment,
        status=Shipment.Status.DELIVERED,
        user=user,
        description=data.get("description") or "Shipment delivered.",
        location=data.get("location", ""),
    )
    return shipment


@transaction.atomic
def update_shipment(order, *, user, data: dict) -> Shipment:
    from apps.orders.models import Order

    order = Order.objects.select_for_update().get(pk=order.pk)
    if order.status == Order.Status.CANCELLED:
        raise ValidationError(
            {"detail": "Cancelled orders cannot have shipment updates."}
        )
    if order.status not in (Order.Status.SHIPPED, Order.Status.DELIVERED):
        raise ValidationError(
            {
                "detail": (
                    "Move the order to shipped before adding tracking details."
                )
            }
        )

    shipment = (
        Shipment.objects.select_for_update()
        .filter(order=order)
        .first()
    )
    if shipment is None:
        shipment = Shipment.objects.create(
            order=order,
            status=Shipment.Status.IN_TRANSIT,
            shipped_at=timezone.now(),
        )

    old_status = shipment.status
    for field in (
        "carrier",
        "tracking_number",
        "tracking_url",
        "estimated_delivery_date",
    ):
        if field in data and data[field] is not None:
            setattr(shipment, field, data[field])

    requested_status = data.get("status") or shipment.status
    if (
        order.status == Order.Status.DELIVERED
        and requested_status != Shipment.Status.DELIVERED
    ):
        raise ValidationError(
            {"status": "A delivered order cannot move to another status."}
        )

    shipment.status = requested_status
    if requested_status == Shipment.Status.DELIVERED:
        if shipment.delivered_at is None:
            shipment.delivered_at = timezone.now()
    elif requested_status in (
        Shipment.Status.IN_TRANSIT,
        Shipment.Status.OUT_FOR_DELIVERY,
    ):
        if shipment.shipped_at is None:
            shipment.shipped_at = timezone.now()

    shipment.save()

    if requested_status == Shipment.Status.DELIVERED:
        order.status = Order.Status.DELIVERED
        if order.delivered_at is None:
            order.delivered_at = timezone.now()
        order.save(update_fields=("status", "delivered_at", "updated_at"))

    if requested_status != old_status or data.get("description") or data.get(
        "location"
    ):
        _record_event(
            shipment,
            status=requested_status,
            user=user,
            description=data.get("description", ""),
            location=data.get("location", ""),
        )

    return shipment
