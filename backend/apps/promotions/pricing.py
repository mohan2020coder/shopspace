"""Pure pricing helpers for promotions and coupons.

Automatic promotions are applied per product. The best single matching
promotion wins; promotions never stack. A coupon is applied to the discounted
order subtotal afterwards. All money is quantized to two decimal places using
``ROUND_HALF_UP`` so displayed totals match the API values.
"""
from __future__ import annotations

from datetime import datetime
from decimal import ROUND_HALF_UP, Decimal

from django.db.models import Q
from django.utils import timezone

from .models import Coupon, Promotion

MONEY_QUANTUM = Decimal("0.01")
HUNDRED = Decimal("100")


def money(value) -> Decimal:
    return Decimal(value).quantize(MONEY_QUANTUM, rounding=ROUND_HALF_UP)


def active_promotions(now: datetime | None = None) -> list[Promotion]:
    """Return every currently live promotion, best priority first."""
    now = now or timezone.now()
    queryset = (
        Promotion.objects.filter(is_active=True)
        .filter(Q(starts_at__isnull=True) | Q(starts_at__lte=now))
        .filter(Q(ends_at__isnull=True) | Q(ends_at__gte=now))
        .select_related("product", "category", "brand", "seller")
        .order_by("-priority", "-created_at", "-id")
    )
    return list(queryset)


def promotion_discount(promotion: Promotion, price) -> Decimal:
    price = money(price)
    if price <= 0:
        return money(0)
    if promotion.discount_type == Promotion.DiscountType.PERCENTAGE:
        amount = money(price * promotion.value / HUNDRED)
    else:
        amount = money(promotion.value)
    return min(amount, price)


def best_promotion(
    product,
    promotions: list[Promotion],
) -> tuple[Promotion | None, Decimal]:
    """Return the highest-value promotion matching a product, with its amount."""
    best: Promotion | None = None
    best_amount = money(0)
    best_key: tuple[Decimal, int, int] | None = None

    for promotion in promotions:
        if not promotion.matches(product):
            continue
        amount = promotion_discount(promotion, product.price)
        if amount <= 0:
            continue
        key = (amount, promotion.priority, promotion.pk)
        if best_key is None or key > best_key:
            best = promotion
            best_amount = amount
            best_key = key
    return best, best_amount


def promotion_summary(promotion: Promotion | None) -> dict | None:
    if promotion is None:
        return None
    return {
        "id": promotion.pk,
        "name": promotion.name,
        "discount_type": promotion.discount_type,
        "value": format(promotion.value, ".2f"),
        "ends_at": promotion.ends_at.isoformat() if promotion.ends_at else None,
    }


def product_pricing(product, promotions: list[Promotion]) -> dict:
    """Calculate promotion-aware pricing for a single product."""
    promotion, amount = best_promotion(product, promotions)
    amount = money(amount)
    base = money(product.price)
    effective = money(base - amount)
    percent = 0
    if base > 0 and amount > 0:
        percent = int(
            (amount / base * HUNDRED).quantize(
                Decimal("1"), rounding=ROUND_HALF_UP
            )
        )
    return {
        "effective_price": effective,
        "discount_amount": amount,
        "discount_percent": percent,
        "promotion": promotion_summary(promotion),
    }


def coupon_discount(
    coupon: Coupon | None,
    subtotal,
    currency: str,
    now: datetime | None = None,
) -> tuple[Decimal, str | None]:
    """Return ``(discount, error_message)`` for a candidate coupon."""
    if coupon is None:
        return money(0), None

    now = now or timezone.now()
    if not coupon.is_active:
        return money(0), "This coupon is not active."
    if coupon.starts_at and now < coupon.starts_at:
        return money(0), "This coupon is not available yet."
    if coupon.ends_at and now > coupon.ends_at:
        return money(0), "This coupon has expired."

    coupon_currency = (coupon.currency or "INR").upper()
    cart_currency = (currency or "INR").upper()
    if coupon_currency != cart_currency:
        return money(0), (
            f"This coupon is only valid for {coupon_currency} carts."
        )

    subtotal = money(subtotal)
    if subtotal <= 0:
        return money(0), "Add items to your cart before using this coupon."
    if subtotal < coupon.min_order_amount:
        return money(0), (
            "Spend at least "
            f"{coupon_currency} {format(coupon.min_order_amount, '.2f')} "
            "to use this coupon."
        )

    if coupon.discount_type == Coupon.DiscountType.PERCENTAGE:
        amount = money(subtotal * coupon.value / HUNDRED)
    else:
        amount = money(coupon.value)

    if coupon.max_discount_amount is not None:
        amount = min(amount, money(coupon.max_discount_amount))
    amount = min(amount, subtotal)
    return amount, None
