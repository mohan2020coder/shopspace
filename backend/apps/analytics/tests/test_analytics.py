from datetime import timedelta
from decimal import Decimal

import pytest
from django.urls import reverse
from django.utils import timezone

from apps.commissions.models import CommissionRecord
from apps.orders.models import Order, OrderItem


def make_order(user, number, *, placed_at=None, total="100.00", status=Order.Status.DELIVERED, payment_status=Order.PaymentStatus.PAID):
    order = Order.objects.create(
        user=user,
        number=number,
        status=status,
        payment_status=payment_status,
        currency="INR",
        subtotal=total,
        discount_total="0.00",
        shipping_total="0.00",
        total=total,
        shipping_name="A",
        shipping_phone="1",
        shipping_address1="x",
        shipping_city="c",
        shipping_state="s",
        shipping_postal_code="1",
        shipping_country="IN",
    )
    if placed_at is not None:
        Order.objects.filter(pk=order.pk).update(placed_at=placed_at)
        order.refresh_from_db()
    return order


def make_item(order, seller, name, *, quantity=1, total="100.00"):
    return OrderItem.objects.create(
        order=order,
        seller=seller,
        product_name=name,
        product_slug=name.lower().replace(" ", "-"),
        sku=f"SKU-{name.lower().replace(' ', '-')}",
        seller_name="Demo Store",
        currency="INR",
        base_unit_price=total,
        unit_price=total,
        quantity=quantity,
        line_subtotal=total,
        line_total=total,
    )


@pytest.mark.django_db
def test_admin_analytics_requires_admin_role(api, customer, admin):
    url = reverse("analytics:admin-analytics")

    response = api.get(url)
    assert response.status_code in (401, 403)

    api.force_authenticate(user=customer)
    assert api.get(url).status_code == 403

    api.force_authenticate(user=admin)
    assert api.get(url).status_code == 200


@pytest.mark.django_db
def test_admin_analytics_reports_revenue_products_sellers_and_period(api, admin, customer, seller, other_seller):
    order = make_order(customer, "SS-ANA-1", total="300.00")
    main_item = make_item(order, seller, "Main Product", quantity=2, total="200.00")
    make_item(order, other_seller, "Other Product", total="100.00")
    old_order = make_order(
        customer,
        "SS-ANA-OLD",
        placed_at=timezone.now() - timedelta(days=60),
        total="999.00",
    )
    make_item(old_order, seller, "Old Product", total="999.00")
    CommissionRecord.objects.create(
        order=order,
        order_item=main_item,
        seller=seller,
        currency="INR",
        gross_amount="200.00",
        commission_rate=Decimal("10.00"),
        commission_amount="20.00",
        seller_earning="180.00",
        status=CommissionRecord.Status.PENDING,
    )

    api.force_authenticate(user=admin)
    response = api.get(reverse("analytics:admin-analytics"), {"days": 30})

    assert response.status_code == 200
    body = response.data
    assert body["range"]["days"] == 30
    assert body["summary"]["orders"] == 1
    assert body["summary"]["paid_orders"] == 1
    assert body["summary"]["units_sold"] == 3
    assert body["summary"]["revenue_by_currency"][0]["revenue"] == "300.00"
    assert body["summary"]["commission_by_currency"][0]["amount"] == "20.00"
    assert body["top_products"][0]["name"] == "Main Product"
    assert len(body["top_sellers"]) == 2
    assert sum(day["revenue"] != "0.00" for day in body["sales"]) == 1
    assert any(row["status"] == Order.Status.DELIVERED for row in body["order_statuses"])


@pytest.mark.django_db
def test_seller_analytics_is_scoped_to_own_store(api, seller, other_seller, customer):
    order = make_order(customer, "SS-ANA-SELLER", total="300.00")
    own_item = make_item(order, seller, "My Product", quantity=2, total="240.00")
    make_item(order, other_seller, "Their Product", total="180.00")
    CommissionRecord.objects.create(
        order=order,
        order_item=own_item,
        seller=seller,
        currency="INR",
        gross_amount="240.00",
        commission_rate=Decimal("10.00"),
        commission_amount="24.00",
        seller_earning="216.00",
        status=CommissionRecord.Status.PENDING,
    )

    api.force_authenticate(user=seller)
    response = api.get(reverse("analytics:seller-analytics"), {"days": 30})

    assert response.status_code == 200
    body = response.data
    assert body["summary"]["paid_orders"] == 1
    assert body["summary"]["units_sold"] == 2
    assert body["summary"]["revenue_by_currency"][0]["revenue"] == "240.00"
    assert body["summary"]["pending_earning_by_currency"][0]["amount"] == "216.00"
    assert [row["name"] for row in body["top_products"]] == ["My Product"]
    assert "top_sellers" not in body

    api.force_authenticate(user=customer)
    assert api.get(reverse("analytics:seller-analytics")).status_code == 403


@pytest.mark.django_db
@pytest.mark.parametrize(
    "report_format,content_type,prefix",
    [
        ("csv", "text/csv", b"\xef\xbb\xbf"),
        ("xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", b"PK"),
        ("pdf", "application/pdf", b"%PDF"),
    ],
)
def test_admin_analytics_exports_all_supported_formats(
    api, admin, customer, seller, report_format, content_type, prefix
):
    order = make_order(customer, "SS-ANA-EXPORT", total="100.00")
    make_item(order, seller, "Export Product", total="100.00")

    api.force_authenticate(user=admin)
    response = api.get(
        reverse("analytics:admin-analytics-export"),
        {"days": 30, "format": report_format},
    )

    assert response.status_code == 200
    assert response["Content-Type"].startswith(content_type)
    assert "shopsphere-admin-analytics-30d" in response["Content-Disposition"]
    assert response.content.startswith(prefix)


@pytest.mark.django_db
def test_analytics_export_rejects_unknown_format(api, admin):
    api.force_authenticate(user=admin)
    response = api.get(
        reverse("analytics:admin-analytics-export"), {"format": "docx"}
    )
    assert response.status_code == 400


@pytest.mark.django_db
def test_seller_csv_export_contains_only_own_products(api, seller, other_seller, customer):
    order = make_order(customer, "SS-ANA-EXPORT-SCOPE", total="300.00")
    make_item(order, seller, "Mine Export", total="120.00")
    make_item(order, other_seller, "Hidden Export", total="180.00")

    api.force_authenticate(user=seller)
    response = api.get(
        reverse("analytics:seller-analytics-export"),
        {"days": 30, "format": "csv"},
    )

    assert response.status_code == 200
    text = response.content.decode("utf-8-sig")
    assert "Mine Export" in text
    assert "Hidden Export" not in text
    assert "Top Sellers" not in text

    api.force_authenticate(user=seller)
    assert api.get(reverse("analytics:admin-analytics-export")).status_code == 403
