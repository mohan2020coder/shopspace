"""Stock write operations. Every change is recorded in the movement ledger."""
from __future__ import annotations

from django.db import transaction
from rest_framework.exceptions import ValidationError

from .models import Inventory, StockMovement

EDITABLE_FIELDS = (
    "low_stock_threshold",
    "track_inventory",
    "allow_backorder",
)


def _actor(user):
    return user if getattr(user, "is_authenticated", False) else None


def _record(
    inventory: Inventory,
    movement_type: str,
    *,
    quantity_delta: int = 0,
    reserved_delta: int = 0,
    note: str = "",
    user=None,
) -> StockMovement:
    return StockMovement.objects.create(
        product=inventory.product,
        movement_type=movement_type,
        quantity_delta=quantity_delta,
        reserved_delta=reserved_delta,
        quantity_after=inventory.quantity,
        reserved_after=inventory.reserved_quantity,
        note=(note or "")[:255],
        created_by=_actor(user),
    )


def _lock(inventory: Inventory) -> Inventory:
    return Inventory.objects.select_for_update().get(pk=inventory.pk)


@transaction.atomic
def ensure_inventory(product) -> Inventory:
    inventory, _ = Inventory.objects.get_or_create(product=product)
    return inventory


@transaction.atomic
def update_inventory(
    inventory: Inventory,
    data: dict,
    *,
    user=None,
    note: str = "",
) -> Inventory:
    """Replace stock settings. ``reserved_quantity`` is never set directly."""
    inventory = _lock(inventory)
    data = dict(data)

    quantity = int(data.pop("quantity", inventory.quantity))
    if quantity < 0:
        raise ValidationError({"quantity": "Stock cannot be negative."})

    allow_backorder = bool(
        data.get("allow_backorder", inventory.allow_backorder)
    )
    if not allow_backorder and inventory.reserved_quantity > quantity:
        raise ValidationError(
            {
                "quantity": (
                    "Cannot set on-hand stock below the reserved quantity "
                    f"({inventory.reserved_quantity}) unless backorders are "
                    "allowed."
                )
            }
        )

    delta = quantity - inventory.quantity
    inventory.quantity = quantity

    for field in EDITABLE_FIELDS:
        if field in data:
            setattr(inventory, field, data[field])

    inventory.save()

    if delta:
        _record(
            inventory,
            StockMovement.MovementType.RESTOCK
            if delta > 0
            else StockMovement.MovementType.ADJUSTMENT,
            quantity_delta=delta,
            note=note,
            user=user,
        )
    return inventory


@transaction.atomic
def adjust_quantity(
    inventory: Inventory,
    delta: int,
    *,
    user=None,
    note: str = "",
) -> Inventory:
    delta = int(delta)
    if delta == 0:
        raise ValidationError(
            {"quantity_delta": "Enter a non-zero stock adjustment."}
        )

    inventory = _lock(inventory)
    new_quantity = inventory.quantity + delta
    if new_quantity < 0:
        raise ValidationError(
            {"quantity_delta": "Stock cannot be adjusted below zero."}
        )
    if (
        not inventory.allow_backorder
        and new_quantity < inventory.reserved_quantity
    ):
        raise ValidationError(
            {
                "quantity_delta": (
                    "Stock cannot be adjusted below the reserved quantity "
                    f"({inventory.reserved_quantity})."
                )
            }
        )

    inventory.quantity = new_quantity
    inventory.save()
    _record(
        inventory,
        StockMovement.MovementType.ADJUSTMENT,
        quantity_delta=delta,
        note=note,
        user=user,
    )
    return inventory


@transaction.atomic
def reserve_stock(
    inventory: Inventory,
    quantity: int,
    *,
    user=None,
    note: str = "",
) -> Inventory:
    """Hold stock for a cart/order. No-op when inventory is untracked."""
    quantity = int(quantity)
    if quantity <= 0:
        raise ValidationError({"quantity": "Reserve at least one unit."})

    inventory = _lock(inventory)
    if not inventory.track_inventory:
        return inventory

    available = inventory.quantity - inventory.reserved_quantity
    if not inventory.allow_backorder and available < quantity:
        raise ValidationError(
            {"quantity": f"Only {max(available, 0)} units are available."}
        )

    inventory.reserved_quantity += quantity
    inventory.save()
    _record(
        inventory,
        StockMovement.MovementType.RESERVATION,
        reserved_delta=quantity,
        note=note,
        user=user,
    )
    return inventory


@transaction.atomic
def release_stock(
    inventory: Inventory,
    quantity: int,
    *,
    user=None,
    note: str = "",
) -> Inventory:
    """Release a previous reservation."""
    quantity = int(quantity)
    if quantity <= 0:
        raise ValidationError({"quantity": "Release at least one unit."})

    inventory = _lock(inventory)
    if inventory.reserved_quantity < quantity:
        raise ValidationError(
            {
                "quantity": (
                    "Cannot release more than the reserved quantity "
                    f"({inventory.reserved_quantity})."
                )
            }
        )

    inventory.reserved_quantity -= quantity
    inventory.save()
    _record(
        inventory,
        StockMovement.MovementType.RELEASE,
        reserved_delta=-quantity,
        note=note,
        user=user,
    )
    return inventory


@transaction.atomic
def commit_sale(
    inventory: Inventory,
    quantity: int,
    *,
    user=None,
    note: str = "",
) -> Inventory:
    """Convert held cart reservations into a completed sale.

    On-hand stock is reduced only by the units actually available; backordered
    units release their reservation without taking on-hand stock negative.
    Untracked products simply release any stale reservation.
    """
    quantity = int(quantity)
    if quantity <= 0:
        raise ValidationError({"quantity": "Sell at least one unit."})

    inventory = _lock(inventory)
    if inventory.reserved_quantity < quantity:
        raise ValidationError(
            {
                "quantity": (
                    "Cannot sell more than the reserved quantity "
                    f"({inventory.reserved_quantity})."
                )
            }
        )

    if not inventory.track_inventory:
        inventory.reserved_quantity -= quantity
        inventory.save()
        _record(
            inventory,
            StockMovement.MovementType.RELEASE,
            reserved_delta=-quantity,
            note=note,
            user=user,
        )
        return inventory

    sold_from_stock = min(quantity, inventory.quantity)
    inventory.quantity -= sold_from_stock
    inventory.reserved_quantity -= quantity
    inventory.save()
    _record(
        inventory,
        StockMovement.MovementType.SALE,
        quantity_delta=-sold_from_stock,
        reserved_delta=-quantity,
        note=note,
        user=user,
    )
    return inventory


@transaction.atomic
def return_stock(
    inventory: Inventory,
    quantity: int,
    *,
    user=None,
    note: str = "",
) -> Inventory:
    """Put previously sold units back on hand after a cancellation."""
    quantity = int(quantity)
    if quantity <= 0:
        raise ValidationError({"quantity": "Return at least one unit."})

    inventory = _lock(inventory)
    inventory.quantity += quantity
    inventory.save()
    _record(
        inventory,
        StockMovement.MovementType.RETURN,
        quantity_delta=quantity,
        note=note,
        user=user,
    )
    return inventory
