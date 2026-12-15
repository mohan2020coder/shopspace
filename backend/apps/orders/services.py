"""Order checkout, status transitions and cancellation stock handling."""
from __future__ import annotations

import secrets

from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.cart.models import Cart, CartItem
from apps.cart.pricing import price_cart
from apps.catalog.models import Product
from apps.inventory import services as inventory_services
from apps.promotions.pricing import money
from apps.shipping import services as shipping_services

from .models import Order, OrderItem

ALLOWED_TRANSITIONS = {
    Order.Status.PENDING: {Order.Status.CONFIRMED, Order.Status.CANCELLED},
    Order.Status.CONFIRMED: {Order.Status.PROCESSING, Order.Status.CANCELLED},
    Order.Status.PROCESSING: {Order.Status.SHIPPED, Order.Status.CANCELLED},
    Order.Status.SHIPPED: {Order.Status.DELIVERED},
    Order.Status.DELIVERED: set(),
    Order.Status.CANCELLED: set(),
}


def _actor(user):
    return user if getattr(user, "is_authenticated", False) else None


def _generate_number() -> str:
    stamp = timezone.now().strftime("%Y%m%d")
    for _ in range(20):
        candidate = f"SS-{stamp}-{secrets.token_hex(3).upper()}"
        if not Order.objects.filter(number=candidate).exists():
            return candidate
    raise ValidationError({"detail": "Could not allocate an order number."})


def _primary_image_url(product: Product) -> str:
    images = list(product.images.all())
    if not images:
        return ""
    for image in images:
        if image.is_primary:
            return image.image_url
    return images[0].image_url


def _seller_name(product: Product) -> str:
    profile = getattr(product.seller, "seller_profile", None)
    if profile and profile.store_name:
        return profile.store_name[:150]
    full_name = product.seller.full_name
    return (full_name or product.seller.email)[:150]


@transaction.atomic
def checkout(user, shipping: dict) -> Order:
    """Create an immutable order from the user's cart and clear the cart."""
    cart = Cart.objects.select_for_update().filter(user=user).first()
    if cart is None:
        raise ValidationError({"cart": "Your cart is empty."})

    items = list(
        CartItem.objects.select_for_update()
        .select_related("product", "product__seller")
        .filter(cart=cart)
    )
    if not items:
        raise ValidationError({"cart": "Your cart is empty."})

    for item in items:
        if item.product.status != Product.Status.ACTIVE:
            raise ValidationError(
                {
                    "cart": (
                        f"{item.product.name} is no longer available. "
                        "Remove it from your cart to continue."
                    )
                }
            )

    pricing = price_cart(cart)
    if len(pricing.totals) != 1:
        raise ValidationError(
            {
                "cart": (
                    "Checkout requires a cart with a single currency. "
                    "Remove items from other currencies to continue."
                )
            }
        )
    total = pricing.totals[0]
    if cart.coupon_id is not None and pricing.coupon_message:
        raise ValidationError({"coupon": pricing.coupon_message})

    coupon_applied = (
        pricing.coupon is not None
        and pricing.coupon_message is None
        and pricing.coupon_discount > 0
    )

    shipping_method = pricing.shipping_method
    shipping_total = money(total.get("shipping", pricing.shipping_total))
    shipping_message = pricing.shipping_message
    if cart.shipping_method_id and shipping_method is None:
        raise ValidationError({"shipping_method": shipping_message or "Selected shipping method is not available."})

    order = Order.objects.create(
        number=_generate_number(),
        user=user,
        currency=total["currency"],
        subtotal=total["subtotal"],
        discount_total=total["discount"],
        coupon_code=pricing.coupon.code if coupon_applied else "",
        coupon_discount=(
            money(pricing.coupon_discount) if coupon_applied else money(0)
        ),
        shipping_total=shipping_total,
        shipping_method_code=shipping_method.code if shipping_method else "",
        shipping_method_name=shipping_method.name if shipping_method else "",
        shipping_rate=money(shipping_method.rate) if shipping_method else money(0),
        total=total["total"],
        shipping_name=shipping["shipping_name"],
        shipping_phone=shipping["shipping_phone"],
        shipping_address1=shipping["shipping_address1"],
        shipping_address2=shipping.get("shipping_address2", ""),
        shipping_city=shipping["shipping_city"],
        shipping_state=shipping["shipping_state"],
        shipping_postal_code=shipping["shipping_postal_code"],
        shipping_country=shipping.get("shipping_country") or "India",
        customer_note=shipping.get("customer_note", ""),
    )

    for item in items:
        product = item.product
        inventory = getattr(product, "inventory", None)
        if inventory is not None and inventory.track_inventory:
            if item.reserved_quantity != item.quantity:
                raise ValidationError(
                    {
                        "cart": (
                            f"Stock for {product.name} changed while checking "
                            "out. Refresh your cart and try again."
                        )
                    }
                )

        stock_quantity = 0
        if inventory is not None and item.reserved_quantity:
            quantity_before = inventory.quantity
            updated = inventory_services.commit_sale(
                inventory,
                item.reserved_quantity,
                user=user,
                note=f"Order {order.number}",
            )
            stock_quantity = max(quantity_before - updated.quantity, 0)

        line = pricing.lines[item.pk]
        promotion = line.promotion
        OrderItem.objects.create(
            order=order,
            product=product,
            seller=product.seller,
            product_name=product.name,
            product_slug=product.slug,
            sku=product.sku,
            seller_name=_seller_name(product),
            image_url=_primary_image_url(product),
            currency=total["currency"],
            base_unit_price=line.base_unit_price,
            unit_price=line.unit_price,
            quantity=item.quantity,
            line_subtotal=line.line_subtotal,
            discount_amount=line.discount_amount,
            line_total=line.line_total,
            promotion_name=(promotion["name"] if promotion else "")[:150],
            stock_quantity=stock_quantity,
        )

    CartItem.objects.filter(cart=cart).delete()
    cart.coupon = None
    cart.coupon_applied_at = None
    cart.shipping_method = None
    cart.save(
        update_fields=("coupon", "coupon_applied_at", "shipping_method", "updated_at")
    )
    return order


@transaction.atomic
def update_status(
    order: Order,
    new_status: str,
    *,
    user=None,
    reason: str = "",
) -> Order:
    """Apply a validated order status transition, restocking on cancellation."""
    if new_status not in Order.Status.values:
        raise ValidationError({"status": "Unknown order status."})

    order = (
        Order.objects.select_for_update()
        .prefetch_related("items__product")
        .get(pk=order.pk)
    )
    allowed = ALLOWED_TRANSITIONS.get(order.status, set())
    if new_status not in allowed:
        current = Order.Status(order.status).label
        target = Order.Status(new_status).label
        raise ValidationError(
            {"status": f"Cannot change a {current.lower()} order to {target.lower()}."}
        )

    if new_status == Order.Status.CANCELLED:
        for item in order.items.all():
            if item.stock_quantity <= 0 or item.product is None:
                continue
            inventory = getattr(item.product, "inventory", None)
            if inventory is None:
                continue
            inventory_services.return_stock(
                inventory,
                item.stock_quantity,
                user=user,
                note=f"Cancelled order {order.number}",
            )
        order.cancelled_at = timezone.now()
        order.cancelled_by = _actor(user)
        order.cancellation_reason = (reason or "").strip()[:255]

        from apps.payments.models import Payment

        order.payments.filter(status=Payment.Status.CREATED).update(
            status=Payment.Status.CANCELLED,
            failure_message="Order cancelled.",
            cancelled_at=order.cancelled_at,
            updated_at=order.cancelled_at,
        )

    if new_status == Order.Status.DELIVERED:
        order.delivered_at = timezone.now()

    order.status = new_status
    order.save(
        update_fields=(
            "status",
            "cancelled_at",
            "cancelled_by",
            "cancellation_reason",
            "delivered_at",
            "updated_at",
        )
    )
    return order
