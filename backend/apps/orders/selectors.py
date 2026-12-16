"""Read queries and filtering for customer, admin and seller order views."""
from __future__ import annotations

from django.db.models import Prefetch, Q, QuerySet
from django.utils.dateparse import parse_date

from .models import Order, OrderItem

ORDERING_CHOICES = {
    "placed_at",
    "-placed_at",
    "total",
    "-total",
    "updated_at",
    "-updated_at",
}


def _items():
    return OrderItem.objects.select_related("product").order_by("id")


def _shipment_qs():
    from apps.shipping.models import Shipment, ShipmentEvent
    return Shipment.objects.prefetch_related(
        Prefetch("events", queryset=ShipmentEvent.objects.select_related("created_by").order_by("-occurred_at", "-id"))
    )


def order_queryset() -> QuerySet[Order]:
    return Order.objects.select_related("user").prefetch_related(
        Prefetch("items", queryset=_items()),
        Prefetch("shipment", queryset=_shipment_qs()),
        "return_requests",
    )


def customer_orders(user) -> QuerySet[Order]:
    return order_queryset().filter(user=user)


def admin_orders() -> QuerySet[Order]:
    return order_queryset()


def seller_order_queryset(user) -> QuerySet[Order]:
    return (
        Order.objects.select_related("user")
        .filter(items__seller=user)
        .distinct()
        .prefetch_related(
            "return_requests",
            Prefetch("shipment", queryset=_shipment_qs()),
            Prefetch(
                "items",
                queryset=OrderItem.objects.select_related("product").order_by(
                    "id"
                ),
                to_attr="all_items",
            ),
            Prefetch(
                "items",
                queryset=OrderItem.objects.select_related("product")
                .filter(seller=user)
                .order_by("id"),
                to_attr="seller_items",
            ),
        )
    )


def filter_orders(
    queryset: QuerySet[Order],
    params,
    *,
    seller=None,
) -> QuerySet[Order]:
    status = params.get("status")
    if status in Order.Status.values:
        queryset = queryset.filter(status=status)

    search = (params.get("q") or "").strip()
    if search:
        queryset = queryset.filter(
            Q(number__icontains=search)
            | Q(user__email__icontains=search)
            | Q(shipping_name__icontains=search)
        )

    date_from = parse_date(params.get("date_from") or "")
    if date_from is not None:
        queryset = queryset.filter(placed_at__date__gte=date_from)

    date_to = parse_date(params.get("date_to") or "")
    if date_to is not None:
        queryset = queryset.filter(placed_at__date__lte=date_to)

    if seller is not None:
        queryset = queryset.filter(items__seller=seller).distinct()

    ordering = params.get("ordering") or "-placed_at"
    if ordering not in ORDERING_CHOICES:
        ordering = "-placed_at"
    return queryset.order_by(ordering, "-id")


def seller_can_manage(order: Order, user) -> bool:
    """True when every line belongs to this seller, so status is unambiguous."""
    items = getattr(order, "all_items", None)
    if items is None:
        items = list(order.items.all())
    return bool(items) and all(item.seller_id == user.pk for item in items)
