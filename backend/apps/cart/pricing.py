"""Price a cart with automatic promotions and an optional coupon."""
from __future__ import annotations

from dataclasses import dataclass, field
from decimal import Decimal

from apps.promotions.models import Coupon
from apps.promotions.pricing import (
    active_promotions,
    coupon_discount,
    money,
    product_pricing,
)
from apps.shipping.services import quote_shipping

_UNSET = object()


@dataclass
class CartLinePricing:
    base_unit_price: Decimal
    unit_price: Decimal
    line_subtotal: Decimal
    discount_amount: Decimal
    line_total: Decimal
    promotion: dict | None


@dataclass
class CartPricing:
    lines: dict[int, CartLinePricing] = field(default_factory=dict)
    totals: list[dict] = field(default_factory=list)
    coupon: Coupon | None = None
    coupon_discount: Decimal = field(default_factory=lambda: money(0))
    coupon_message: str | None = None
    shipping_method: object | None = None
    shipping_total: Decimal = field(default_factory=lambda: money(0))
    shipping_message: str | None = None


def price_cart(
    cart,
    *,
    coupon=_UNSET,
    promotions=None,
) -> CartPricing:
    """Return line and total pricing for a cart.

    Passing ``coupon`` checks a candidate coupon without saving it, which the
    apply-coupon service uses before persisting the cart.
    """
    if coupon is _UNSET:
        coupon = cart.coupon
    if promotions is None:
        promotions = active_promotions()

    pricing = CartPricing(coupon=coupon)
    buckets: dict[str, dict[str, Decimal]] = {}

    for item in cart.items.all():
        product = item.product
        currency = (product.currency or "INR").upper()
        info = product_pricing(product, promotions)
        base_unit = money(product.price)
        unit_price = money(info["effective_price"])
        line_subtotal = money(base_unit * item.quantity)
        line_total = money(unit_price * item.quantity)
        line_discount = money(line_subtotal - line_total)

        pricing.lines[item.pk] = CartLinePricing(
            base_unit_price=base_unit,
            unit_price=unit_price,
            line_subtotal=line_subtotal,
            discount_amount=line_discount,
            line_total=line_total,
            promotion=info["promotion"],
        )

        bucket = buckets.setdefault(
            currency,
            {
                "subtotal": money(0),
                "automatic_discount": money(0),
                "coupon_discount": money(0),
            },
        )
        bucket["subtotal"] += line_subtotal
        bucket["automatic_discount"] += line_discount

    if coupon is not None:
        if not buckets:
            pricing.coupon_message = (
                "Add items to your cart before using this coupon."
            )
        elif len(buckets) > 1:
            pricing.coupon_message = (
                "Coupons can only be applied to a cart with one currency."
            )
        else:
            currency, bucket = next(iter(buckets.items()))
            discounted_subtotal = money(
                bucket["subtotal"] - bucket["automatic_discount"]
            )
            amount, message = coupon_discount(
                coupon,
                discounted_subtotal,
                currency,
            )
            pricing.coupon_message = message
            if message is None:
                bucket["coupon_discount"] = amount
                pricing.coupon_discount = amount

    # shipping
    if len(buckets) == 1:
        currency, bucket = next(iter(buckets.items()))
        discounted_subtotal = money(bucket["subtotal"] - bucket["automatic_discount"] - bucket["coupon_discount"])
        method_code = cart.shipping_method.code if cart.shipping_method_id else None
        try:
            quote = quote_shipping(currency, discounted_subtotal, method_code)
            pricing.shipping_method = quote.method
            pricing.shipping_total = quote.rate
            if cart.shipping_method_id and quote.method is None:
                pricing.shipping_message = "Selected shipping method is no longer available."
        except Exception as exc:
            pricing.shipping_method = cart.shipping_method
            pricing.shipping_total = money(0)
            detail = getattr(exc, "detail", None)
            if isinstance(detail, dict):
                pricing.shipping_message = str(next(iter(detail.values())))
            else:
                pricing.shipping_message = "Selected shipping method is not available."
    elif cart.shipping_method_id:
        pricing.shipping_message = "Shipping can only be selected for a single-currency cart."

    for currency in sorted(buckets):
        bucket = buckets[currency]
        subtotal = money(bucket["subtotal"])
        discount = money(
            bucket["automatic_discount"] + bucket["coupon_discount"]
        )
        shipping = pricing.shipping_total if len(buckets) == 1 else money(0)
        pricing.totals.append(
            {
                "currency": currency,
                "subtotal": subtotal,
                "discount": discount,
                "shipping": shipping,
                "total": money(subtotal - discount + shipping),
            }
        )

    return pricing
