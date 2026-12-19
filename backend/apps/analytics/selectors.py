from collections import defaultdict
from datetime import timedelta
from decimal import Decimal, ROUND_HALF_UP

from django.contrib.auth import get_user_model
from django.db.models import Avg, Count, Sum
from django.db.models.functions import TruncDate
from django.utils import timezone

from apps.catalog.models import Product
from apps.commissions.models import CommissionRecord, Settlement
from apps.inventory.models import Inventory
from apps.orders.models import Order, OrderItem
from apps.returns.models import ReturnRequest
from apps.reviews.models import Review
from apps.sellers.models import SellerProfile

User = get_user_model()
MONEY = Decimal("0.01")


def _money(value) -> Decimal:
    return Decimal(value or 0).quantize(MONEY, rounding=ROUND_HALF_UP)


def period(days: int) -> tuple:
    end = timezone.now()
    start = (end - timedelta(days=max(1, days) - 1)).replace(
        hour=0, minute=0, second=0, microsecond=0
    )
    return start, end


def _order_totals(orders) -> list[dict]:
    rows = (
        orders.values("currency")
        .annotate(
            order_count=Count("id"),
            subtotal=Sum("subtotal"),
            discount_total=Sum("discount_total"),
            shipping_total=Sum("shipping_total"),
            revenue=Sum("total"),
        )
        .order_by("currency")
    )
    result = []
    for row in rows:
        count = row["order_count"] or 0
        revenue = _money(row["revenue"])
        result.append(
            {
                "currency": row["currency"],
                "order_count": count,
                "subtotal": str(_money(row["subtotal"])),
                "discount_total": str(_money(row["discount_total"])),
                "shipping_total": str(_money(row["shipping_total"])),
                "revenue": str(revenue),
                "average_order_value": str(_money(revenue / count)) if count else "0.00",
            }
        )
    return result


def _item_totals(items) -> list[dict]:
    rows = (
        items.values("currency")
        .annotate(
            order_count=Count("order_id", distinct=True),
            line_count=Count("id"),
            units=Sum("quantity"),
            revenue=Sum("line_total"),
            discount=Sum("discount_amount"),
        )
        .order_by("currency")
    )
    return [
        {
            "currency": row["currency"],
            "order_count": row["order_count"] or 0,
            "line_count": row["line_count"] or 0,
            "units": int(row["units"] or 0),
            "revenue": str(_money(row["revenue"])),
            "discount": str(_money(row["discount"])),
        }
        for row in rows
    ]


def _sum_by_currency(qs, field: str) -> list[dict]:
    rows = qs.values("currency").annotate(amount=Sum(field)).order_by("currency")
    return [
        {"currency": row["currency"], "amount": str(_money(row["amount"]))}
        for row in rows
    ]


def _status_breakdown(qs, field: str, choices) -> list[dict]:
    rows = qs.values(field).annotate(count=Count("id")).order_by(field)
    labels = {value: label for value, label in choices}
    return [
        {"status": row[field], "label": labels.get(row[field], row[field]), "count": row["count"]}
        for row in rows
    ]


def _sales_series(orders, start, end) -> list[dict]:
    paid = orders.filter(payment_status=Order.PaymentStatus.PAID).exclude(
        status=Order.Status.CANCELLED
    )
    currencies = sorted(paid.values_list("currency", flat=True).distinct())
    if not currencies:
        return []
    rows = (
        paid.annotate(day=TruncDate("placed_at"))
        .values("day", "currency")
        .annotate(
            order_count=Count("id", distinct=True),
            units=Sum("items__quantity"),
            revenue=Sum("total"),
        )
    )
    by_key = {
        (row["day"], row["currency"]): {
            "orders": row["order_count"],
            "units": int(row["units"] or 0),
            "revenue": _money(row["revenue"]),
        }
        for row in rows
    }
    result = []
    day = start.date()
    last = end.date()
    while day <= last:
        for currency in currencies:
            entry = by_key.get((day, currency))
            result.append(
                {
                    "date": day.isoformat(),
                    "currency": currency,
                    "orders": entry["orders"] if entry else 0,
                    "units": entry["units"] if entry else 0,
                    "revenue": str(entry["revenue"] if entry else _money(0)),
                }
            )
        day += timedelta(days=1)
    return result


def _item_sales_series(items, start, end) -> list[dict]:
    paid = items.filter(order__payment_status=Order.PaymentStatus.PAID).exclude(
        order__status=Order.Status.CANCELLED
    )
    currencies = sorted(paid.values_list("currency", flat=True).distinct())
    if not currencies:
        return []
    rows = (
        paid.annotate(day=TruncDate("order__placed_at"))
        .values("day", "currency")
        .annotate(
            order_count=Count("order_id", distinct=True),
            units=Sum("quantity"),
            revenue=Sum("line_total"),
        )
    )
    by_key = {
        (row["day"], row["currency"]): {
            "orders": row["order_count"],
            "units": int(row["units"] or 0),
            "revenue": _money(row["revenue"]),
        }
        for row in rows
    }
    result = []
    day = start.date()
    last = end.date()
    while day <= last:
        for currency in currencies:
            entry = by_key.get((day, currency))
            result.append(
                {
                    "date": day.isoformat(),
                    "currency": currency,
                    "orders": entry["orders"] if entry else 0,
                    "units": entry["units"] if entry else 0,
                    "revenue": str(entry["revenue"] if entry else _money(0)),
                }
            )
        day += timedelta(days=1)
    return result


def _top_products(items, limit: int = 8) -> list[dict]:
    rows = (
        items.filter(order__payment_status=Order.PaymentStatus.PAID)
        .exclude(order__status=Order.Status.CANCELLED)
        .values(
            "product_id",
            "product_slug",
            "product_name",
            "sku",
            "seller_name",
            "currency",
        )
        .annotate(
            units=Sum("quantity"),
            revenue=Sum("line_total"),
            order_count=Count("order_id", distinct=True),
        )
        .order_by("-revenue", "-units", "product_name")[:limit]
    )
    return [
        {
            "product_id": row["product_id"],
            "slug": row["product_slug"],
            "name": row["product_name"],
            "sku": row["sku"],
            "seller_name": row["seller_name"],
            "currency": row["currency"],
            "units": int(row["units"] or 0),
            "revenue": str(_money(row["revenue"])),
            "order_count": row["order_count"],
        }
        for row in rows
    ]


def _top_sellers(items, commissions, limit: int = 8) -> list[dict]:
    rows = (
        items.filter(order__payment_status=Order.PaymentStatus.PAID)
        .exclude(order__status=Order.Status.CANCELLED)
        .values(
            "seller_id",
            "seller__email",
            "seller__seller_profile__store_name",
            "currency",
        )
        .annotate(
            units=Sum("quantity"),
            revenue=Sum("line_total"),
            order_count=Count("order_id", distinct=True),
        )
    )
    commission_rows = (
        commissions.exclude(status=CommissionRecord.Status.REFUNDED)
        .values("seller_id", "currency")
        .annotate(
            commission_amount=Sum("commission_amount"),
            seller_earning=Sum("seller_earning"),
        )
    )
    commission_map = {
        (row["seller_id"], row["currency"]): row for row in commission_rows
    }
    result = []
    for row in rows:
        commission = commission_map.get((row["seller_id"], row["currency"]), {})
        result.append(
            {
                "seller_id": row["seller_id"],
                "email": row["seller__email"] or "",
                "store_name": row["seller__seller_profile__store_name"] or row["seller__email"] or "",
                "currency": row["currency"],
                "units": int(row["units"] or 0),
                "revenue": str(_money(row["revenue"])),
                "order_count": row["order_count"],
                "commission_amount": str(_money(commission.get("commission_amount"))),
                "seller_earning": str(_money(commission.get("seller_earning"))),
            }
        )
    result.sort(key=lambda item: (Decimal(item["revenue"]), item["units"]), reverse=True)
    return result[:limit]


def _stock_summary(inventory) -> dict:
    rows = inventory.values(
        "quantity",
        "reserved_quantity",
        "low_stock_threshold",
        "track_inventory",
        "allow_backorder",
    )
    counts = defaultdict(int)
    for row in rows:
        if not row["track_inventory"]:
            status = Inventory.StockStatus.IN_STOCK
        else:
            available = row["quantity"] - row["reserved_quantity"]
            if available <= 0:
                status = (
                    Inventory.StockStatus.BACKORDER
                    if row["allow_backorder"]
                    else Inventory.StockStatus.OUT_OF_STOCK
                )
            elif available <= row["low_stock_threshold"]:
                status = Inventory.StockStatus.LOW_STOCK
            else:
                status = Inventory.StockStatus.IN_STOCK
        counts[status] += 1
    return {
        "in_stock": counts[Inventory.StockStatus.IN_STOCK],
        "low_stock": counts[Inventory.StockStatus.LOW_STOCK],
        "out_of_stock": counts[Inventory.StockStatus.OUT_OF_STOCK],
        "backorder": counts[Inventory.StockStatus.BACKORDER],
        "alerts": counts[Inventory.StockStatus.LOW_STOCK]
        + counts[Inventory.StockStatus.OUT_OF_STOCK],
    }


def _range_payload(days: int, start, end) -> dict:
    return {
        "days": days,
        "start": start.isoformat(),
        "end": end.isoformat(),
    }


def admin_analytics(days: int = 30) -> dict:
    start, end = period(days)
    orders = Order.objects.filter(placed_at__gte=start, placed_at__lte=end)
    items = OrderItem.objects.filter(order__placed_at__gte=start, order__placed_at__lte=end)
    paid_orders = orders.filter(payment_status=Order.PaymentStatus.PAID).exclude(
        status=Order.Status.CANCELLED
    )
    paid_items = items.filter(order__payment_status=Order.PaymentStatus.PAID).exclude(
        order__status=Order.Status.CANCELLED
    )
    commissions = CommissionRecord.objects.filter(created_at__gte=start, created_at__lte=end)
    products = Product.objects.all()
    sellers = SellerProfile.objects.all()
    returns = ReturnRequest.objects.filter(requested_at__gte=start, requested_at__lte=end)
    reviews = Review.objects.filter(
        is_approved=True, created_at__gte=start, created_at__lte=end
    )
    rating = reviews.aggregate(average=Avg("rating"))["average"]
    inventory = Inventory.objects.all()

    summary = {
        "orders": orders.count(),
        "paid_orders": paid_orders.count(),
        "cancelled_orders": orders.filter(status=Order.Status.CANCELLED).count(),
        "refunded_orders": orders.filter(payment_status=Order.PaymentStatus.REFUNDED).count(),
        "customers": orders.values("user_id").distinct().count(),
        "new_customers": User.objects.filter(
            role=User.Role.CUSTOMER, date_joined__gte=start, date_joined__lte=end
        ).count(),
        "units_sold": int(paid_items.aggregate(total=Sum("quantity"))["total"] or 0),
        "revenue_by_currency": _order_totals(paid_orders),
        "product_sales_by_currency": _item_totals(paid_items),
        "products": products.count(),
        "active_products": products.filter(status=Product.Status.ACTIVE).count(),
        "pending_products": products.filter(status=Product.Status.PENDING).count(),
        "sellers": sellers.count(),
        "approved_sellers": sellers.filter(status=SellerProfile.Status.APPROVED).count(),
        "pending_sellers": sellers.filter(status=SellerProfile.Status.PENDING).count(),
        "returns_requested": returns.count(),
        "returns_refunded": returns.filter(status=ReturnRequest.Status.REFUNDED).count(),
        "review_count": reviews.count(),
        "average_rating": str(_money(rating)) if rating is not None else None,
        "commission_by_currency": _sum_by_currency(
            commissions.exclude(status=CommissionRecord.Status.REFUNDED),
            "commission_amount",
        ),
        "seller_earnings_by_currency": _sum_by_currency(
            commissions.exclude(status=CommissionRecord.Status.REFUNDED),
            "seller_earning",
        ),
        "settlements_paid_by_currency": _sum_by_currency(
            Settlement.objects.filter(status=Settlement.Status.PAID, created_at__gte=start),
            "seller_earning",
        ),
        "stock": _stock_summary(inventory),
    }

    return {
        "range": _range_payload(days, start, end),
        "summary": summary,
        "sales": _sales_series(orders, start, end),
        "top_products": _top_products(items),
        "top_sellers": _top_sellers(items, commissions),
        "order_statuses": _status_breakdown(orders, "status", Order.Status.choices),
        "payment_statuses": _status_breakdown(
            orders, "payment_status", Order.PaymentStatus.choices
        ),
    }


def seller_analytics(user, days: int = 30) -> dict:
    start, end = period(days)
    items = OrderItem.objects.filter(
        seller=user, order__placed_at__gte=start, order__placed_at__lte=end
    )
    orders = (
        Order.objects.filter(items__seller=user, placed_at__gte=start, placed_at__lte=end)
        .distinct()
    )
    paid_items = items.filter(order__payment_status=Order.PaymentStatus.PAID).exclude(
        order__status=Order.Status.CANCELLED
    )
    products = Product.objects.filter(seller=user)
    inventory = Inventory.objects.filter(product__seller=user)
    commissions = CommissionRecord.objects.filter(
        seller=user, created_at__gte=start, created_at__lte=end
    )
    reviews = Review.objects.filter(
        product__seller=user,
        is_approved=True,
        created_at__gte=start,
        created_at__lte=end,
    )
    rating = reviews.aggregate(average=Avg("rating"))["average"]
    settled = commissions.filter(status=CommissionRecord.Status.SETTLED)
    pending = commissions.filter(status=CommissionRecord.Status.PENDING)

    summary = {
        "orders": orders.count(),
        "paid_orders": paid_items.values("order_id").distinct().count(),
        "cancelled_orders": orders.filter(status=Order.Status.CANCELLED).count(),
        "units_sold": int(paid_items.aggregate(total=Sum("quantity"))["total"] or 0),
        "revenue_by_currency": _item_totals(paid_items),
        "products": products.count(),
        "active_products": products.filter(status=Product.Status.ACTIVE).count(),
        "pending_products": products.filter(status=Product.Status.PENDING).count(),
        "review_count": reviews.count(),
        "average_rating": str(_money(rating)) if rating is not None else None,
        "commission_by_currency": _sum_by_currency(
            commissions.exclude(status=CommissionRecord.Status.REFUNDED),
            "commission_amount",
        ),
        "seller_earnings_by_currency": _sum_by_currency(
            commissions.exclude(status=CommissionRecord.Status.REFUNDED),
            "seller_earning",
        ),
        "settled_earning_by_currency": _sum_by_currency(settled, "seller_earning"),
        "pending_earning_by_currency": _sum_by_currency(pending, "seller_earning"),
        "stock": _stock_summary(inventory),
    }

    return {
        "range": _range_payload(days, start, end),
        "summary": summary,
        "sales": _item_sales_series(items, start, end),
        "top_products": _top_products(items),
        "order_statuses": _status_breakdown(orders, "status", Order.Status.choices),
        "payment_statuses": _status_breakdown(
            orders, "payment_status", Order.PaymentStatus.choices
        ),
    }
