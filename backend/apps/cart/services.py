"""Cart write operations.

All cart mutations are transactional. Adding or increasing a line reserves the
delta through the inventory service; decreasing or removing a line releases the
part of the line that is actually held, so toggling inventory tracking does not
release stock that belongs to someone else.
"""
from __future__ import annotations

from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import NotFound, ValidationError

from apps.catalog.models import Product
from apps.inventory import services as inventory_services
from apps.promotions.models import Coupon
from apps.shipping.models import ShippingMethod

from .models import MAX_ITEM_QUANTITY, Cart, CartItem
from .pricing import price_cart


def _validated_quantity(value, *, field: str = "quantity") -> int:
    try:
        quantity = int(value)
    except (TypeError, ValueError):
        raise ValidationError({field: "Enter a whole number."})
    if quantity < 1:
        raise ValidationError({field: "Quantity must be at least one."})
    if quantity > MAX_ITEM_QUANTITY:
        raise ValidationError(
            {field: f"You can add at most {MAX_ITEM_QUANTITY} units at a time."}
        )
    return quantity


def _validate_product(product: Product) -> None:
    if product.status != Product.Status.ACTIVE:
        raise ValidationError(
            {"product": "This product is not available for purchase."}
        )


def _lock_cart(user) -> Cart:
    cart, _ = Cart.objects.get_or_create(user=user)
    return Cart.objects.select_for_update().get(pk=cart.pk)


def _touch(cart: Cart) -> None:
    cart.save(update_fields=("updated_at",))


def _reserve(product: Product, quantity: int, user) -> int:
    inventory = inventory_services.ensure_inventory(product)
    if not inventory.track_inventory:
        return 0
    inventory_services.reserve_stock(
        inventory,
        quantity,
        user=user,
        note="Added to cart",
    )
    return quantity


def _release(product: Product, quantity: int, user) -> None:
    if quantity <= 0:
        return
    inventory = inventory_services.ensure_inventory(product)
    inventory_services.release_stock(
        inventory,
        quantity,
        user=user,
        note="Removed from cart",
    )


def get_or_create_cart(user) -> Cart:
    cart, _ = Cart.objects.get_or_create(user=user)
    return cart


@transaction.atomic
def add_item(user, product: Product, quantity) -> CartItem:
    quantity = _validated_quantity(quantity)
    _validate_product(product)

    cart = _lock_cart(user)
    item = (
        CartItem.objects.select_for_update()
        .filter(cart=cart, product=product)
        .first()
    )
    current = item.quantity if item else 0
    new_quantity = current + quantity
    if new_quantity > MAX_ITEM_QUANTITY:
        raise ValidationError(
            {
                "quantity": (
                    f"A cart line can contain at most {MAX_ITEM_QUANTITY} units."
                )
            }
        )

    reserved = _reserve(product, quantity, user)
    if item is None:
        item = CartItem.objects.create(
            cart=cart,
            product=product,
            quantity=new_quantity,
            reserved_quantity=reserved,
        )
    else:
        item.quantity = new_quantity
        item.reserved_quantity += reserved
        item.save(
            update_fields=("quantity", "reserved_quantity", "updated_at")
        )
    _touch(cart)
    return item


@transaction.atomic
def update_item(user, item_id: int, quantity) -> CartItem:
    quantity = _validated_quantity(quantity)

    cart = _lock_cart(user)
    item = (
        CartItem.objects.select_for_update()
        .select_related("product")
        .filter(cart=cart, pk=item_id)
        .first()
    )
    if item is None:
        raise NotFound("Cart item was not found.")

    delta = quantity - item.quantity
    if delta > 0:
        _validate_product(item.product)
        reserved = _reserve(item.product, delta, user)
        item.reserved_quantity += reserved
    elif delta < 0:
        release_quantity = min(-delta, item.reserved_quantity)
        _release(item.product, release_quantity, user)
        item.reserved_quantity -= release_quantity

    item.quantity = quantity
    item.save(update_fields=("quantity", "reserved_quantity", "updated_at"))
    _touch(cart)
    return item


@transaction.atomic
def remove_item(user, item_id: int) -> None:
    cart = _lock_cart(user)
    item = (
        CartItem.objects.select_for_update()
        .select_related("product")
        .filter(cart=cart, pk=item_id)
        .first()
    )
    if item is None:
        raise NotFound("Cart item was not found.")

    _release(item.product, item.reserved_quantity, user)
    item.delete()
    if not CartItem.objects.filter(cart=cart).exists():
        cart.coupon = None
        cart.coupon_applied_at = None
        cart.shipping_method = None
        cart.save(
            update_fields=(
                "coupon",
                "coupon_applied_at",
                "shipping_method",
                "updated_at",
            )
        )
    else:
        _touch(cart)


@transaction.atomic
def clear_cart(user) -> None:
    cart = _lock_cart(user)
    items = list(cart.items.select_related("product"))
    for item in items:
        _release(item.product, item.reserved_quantity, user)
    CartItem.objects.filter(cart=cart).delete()
    cart.coupon = None
    cart.coupon_applied_at = None
    cart.shipping_method = None
    cart.save(
        update_fields=(
            "coupon",
            "coupon_applied_at",
            "shipping_method",
            "updated_at",
        )
    )


@transaction.atomic
def apply_coupon(user, code: str) -> Cart:
    normalized = (code or "").strip().upper()
    if not normalized:
        raise ValidationError({"code": "Enter a coupon code."})

    coupon = Coupon.objects.filter(code__iexact=normalized).first()
    if coupon is None:
        raise ValidationError({"code": "This coupon code is not valid."})

    cart = _lock_cart(user)
    pricing = price_cart(cart, coupon=coupon)
    if pricing.coupon_message:
        raise ValidationError({"code": pricing.coupon_message})

    cart.coupon = coupon
    cart.coupon_applied_at = timezone.now()
    cart.save(
        update_fields=(
            "coupon",
            "coupon_applied_at",
            "updated_at",
        )
    )
    return cart


@transaction.atomic
def remove_coupon(user) -> Cart:
    cart = _lock_cart(user)
    if cart.coupon_id is not None:
        cart.coupon = None
        cart.coupon_applied_at = None
        cart.save(
            update_fields=(
                "coupon",
                "coupon_applied_at",
                "updated_at",
            )
        )
    return cart


@transaction.atomic
def set_shipping_method(user, code: str) -> Cart:
    normalized = (code or "").strip()
    if not normalized:
        raise ValidationError({"code": "Select a shipping method."})

    cart = _lock_cart(user)
    pricing = price_cart(cart)
    if not pricing.totals:
        raise ValidationError({"code": "Add items to your cart before selecting shipping."})
    if len(pricing.totals) != 1:
        raise ValidationError({"code": "Shipping can only be selected for a single-currency cart."})

    currency = pricing.totals[0]["currency"]
    method = ShippingMethod.objects.filter(code=normalized, is_active=True, currency__iexact=currency).first()
    if method is None:
        raise ValidationError({"code": "This shipping method is not available for your cart."})

    cart.shipping_method = method
    cart.save(update_fields=("shipping_method", "updated_at"))
    return cart
