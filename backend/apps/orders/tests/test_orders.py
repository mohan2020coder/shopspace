"""Checkout, order snapshots, cancellation and role visibility tests."""
from datetime import timedelta
from decimal import Decimal

import pytest
from django.contrib.auth import get_user_model
from django.urls import reverse
from django.utils import timezone

from apps.catalog.models import Product
from apps.inventory.models import Inventory, StockMovement
from apps.orders.models import Order
from apps.promotions.models import Coupon, Promotion

User = get_user_model()

CART_ADD = "cart:cart-add-item"
CART_COUPON = "cart:cart-coupon"
CART = "cart:cart-list"
CHECKOUT = "orders:order-checkout"
ORDERS = "orders:order-list"
ORDER = "orders:order-detail"
CANCEL = "orders:order-cancel"
ADMIN_ORDERS = "orders:admin-order-list"
ADMIN_ORDER = "orders:admin-order-detail"
ADMIN_STATUS = "orders:admin-order-status"
SELLER_ORDERS = "orders:seller-order-list"
SELLER_ORDER = "orders:seller-order-detail"
SELLER_STATUS = "orders:seller-order-status"

SHIPPING = {
    "shipping_name": "Ada Lovelace",
    "shipping_phone": "9876543210",
    "shipping_address1": "12 Analytical Engine Road",
    "shipping_address2": "Flat 4B",
    "shipping_city": "Bengaluru",
    "shipping_state": "Karnataka",
    "shipping_postal_code": "560001",
    "shipping_country": "India",
    "customer_note": "Leave at reception",
}


def set_stock(product, quantity=10):
    inventory = Inventory.objects.get(product=product)
    inventory.quantity = quantity
    inventory.save(update_fields=("quantity", "updated_at"))
    return inventory


def add_product(api, product, quantity=1):
    return api.post(
        reverse(CART_ADD),
        {"product": product.slug, "quantity": quantity},
        format="json",
    )


def checkout(api, **overrides):
    payload = {**SHIPPING, **overrides}
    return api.post(reverse(CHECKOUT), payload, format="json")


def make_coupon(**kwargs):
    defaults = {
        "code": "SAVE10",
        "discount_type": Coupon.DiscountType.PERCENTAGE,
        "value": Decimal("10.00"),
        "currency": "INR",
        "min_order_amount": Decimal("0.00"),
    }
    defaults.update(kwargs)
    return Coupon.objects.create(**defaults)


@pytest.mark.django_db
def test_checkout_requires_auth_and_a_non_empty_cart(api, customer):
    response = api.post(reverse(CHECKOUT), SHIPPING, format="json")
    assert response.status_code == 401

    api.force_authenticate(customer)
    response = checkout(api)
    assert response.status_code == 400
    assert "cart" in response.json()
    assert Order.objects.count() == 0


@pytest.mark.django_db
def test_checkout_creates_snapshots_and_commits_stock(
    api, customer, seller, make_category, make_product
):
    category = make_category(name="Audio", slug="audio")
    product = make_product(
        seller=seller,
        category=category,
        name="Studio Headphones",
        slug="studio-headphones",
        price=Decimal("100.00"),
    )
    inventory = set_stock(product, 10)
    Promotion.objects.create(
        name="Ten percent off",
        slug="ten-percent-off",
        discount_type=Promotion.DiscountType.PERCENTAGE,
        value=Decimal("10.00"),
        scope=Promotion.Scope.ALL,
        is_active=True,
    )
    make_coupon()
    api.force_authenticate(customer)

    assert add_product(api, product, 2).status_code == 201
    assert (
        api.post(
            reverse(CART_COUPON), {"code": "SAVE10"}, format="json"
        ).status_code
        == 200
    )

    response = checkout(api)

    assert response.status_code == 201, response.json()
    body = response.json()
    assert body["number"].startswith("SS-")
    assert body["status"] == "pending"
    assert body["currency"] == "INR"
    assert body["subtotal"] == "200.00"
    assert body["discount_total"] == "38.00"
    assert body["coupon_code"] == "SAVE10"
    assert body["coupon_discount"] == "18.00"
    assert body["shipping_total"] == "0.00"
    assert body["total"] == "162.00"
    assert body["shipping_name"] == "Ada Lovelace"
    assert body["customer"]["email"] == customer.email
    assert body["items"][0]["product_name"] == "Studio Headphones"
    assert body["items"][0]["base_unit_price"] == "100.00"
    assert body["items"][0]["unit_price"] == "90.00"
    assert body["items"][0]["quantity"] == 2
    assert body["items"][0]["line_subtotal"] == "200.00"
    assert body["items"][0]["discount_amount"] == "20.00"
    assert body["items"][0]["line_total"] == "180.00"

    inventory.refresh_from_db()
    assert inventory.quantity == 8
    assert inventory.reserved_quantity == 0
    assert api.get(reverse(CART)).json()["items"] == []
    assert StockMovement.objects.filter(
        product=product, movement_type=StockMovement.MovementType.SALE
    ).exists()

    product.name = "Renamed Headphones"
    product.price = Decimal("250.00")
    product.save(update_fields=("name", "price", "updated_at"))
    item = Order.objects.get(number=body["number"]).items.get()
    assert item.product_name == "Studio Headphones"
    assert item.base_unit_price == Decimal("100.00")
    assert item.unit_price == Decimal("90.00")


@pytest.mark.django_db
def test_customer_order_visibility_and_cancellation_restock(
    api, customer, seller, make_category, make_product, password
):
    product = make_product(
        seller=seller,
        category=make_category(name="Audio", slug="audio"),
        price=Decimal("50.00"),
    )
    inventory = set_stock(product, 5)
    api.force_authenticate(customer)
    add_product(api, product, 2)
    number = checkout(api).json()["number"]

    other = User.objects.create_user(
        email="other.buyer@example.com", password=password
    )
    api.force_authenticate(other)
    assert api.get(reverse(ORDERS)).json()["results"] == []
    assert api.get(reverse(ORDER, args=[number])).status_code == 404

    api.force_authenticate(customer)
    assert api.get(reverse(ORDER, args=[number])).status_code == 200

    response = api.post(
        reverse(CANCEL, args=[number]), {"reason": "Changed my mind"}, format="json"
    )
    assert response.status_code == 200, response.json()
    body = response.json()
    assert body["status"] == "cancelled"
    assert body["cancellation_reason"] == "Changed my mind"
    inventory.refresh_from_db()
    assert inventory.quantity == 5
    assert inventory.reserved_quantity == 0
    assert StockMovement.objects.filter(
        product=product, movement_type=StockMovement.MovementType.RETURN
    ).exists()

    again = api.post(reverse(CANCEL, args=[number]), format="json")
    assert again.status_code == 400


@pytest.mark.django_db
def test_checkout_rejects_multi_currency_carts(
    api, customer, seller, make_category, make_product
):
    category = make_category(name="Audio", slug="audio")
    first = make_product(
        seller=seller,
        category=category,
        name="Rupee item",
        slug="rupee-item",
        price=Decimal("10.00"),
        currency="INR",
    )
    second = make_product(
        seller=seller,
        category=category,
        name="Dollar item",
        slug="dollar-item",
        price=Decimal("10.00"),
        currency="USD",
    )
    first_inventory = set_stock(first, 5)
    second_inventory = set_stock(second, 5)
    api.force_authenticate(customer)
    add_product(api, first, 1)
    add_product(api, second, 1)

    response = checkout(api)

    assert response.status_code == 400
    assert "cart" in response.json()
    assert Order.objects.count() == 0
    first_inventory.refresh_from_db()
    second_inventory.refresh_from_db()
    assert first_inventory.reserved_quantity == 1
    assert second_inventory.reserved_quantity == 1


@pytest.mark.django_db
def test_checkout_rejects_product_that_became_inactive(
    api, customer, seller, make_category, make_product
):
    product = make_product(
        seller=seller,
        category=make_category(name="Audio", slug="audio"),
    )
    inventory = set_stock(product, 5)
    api.force_authenticate(customer)
    add_product(api, product, 2)
    product.status = Product.Status.DRAFT
    product.save(update_fields=("status", "updated_at"))

    response = checkout(api)

    assert response.status_code == 400
    assert "cart" in response.json()
    assert Order.objects.count() == 0
    inventory.refresh_from_db()
    assert inventory.reserved_quantity == 2


@pytest.mark.django_db
def test_seller_sees_only_own_items_and_manages_single_seller_orders(
    api,
    customer,
    seller,
    other_seller,
    make_category,
    make_product,
):
    category = make_category(name="Audio", slug="audio")
    first = make_product(
        seller=seller,
        category=category,
        name="First product",
        slug="first-product",
        price=Decimal("20.00"),
    )
    second = make_product(
        seller=other_seller,
        category=category,
        name="Second product",
        slug="second-product",
        price=Decimal("30.00"),
    )
    set_stock(first, 10)
    set_stock(second, 10)
    api.force_authenticate(customer)
    add_product(api, first, 1)
    add_product(api, second, 1)
    mixed_number = checkout(api).json()["number"]

    api.force_authenticate(seller)
    mixed = api.get(reverse(SELLER_ORDER, args=[mixed_number]))
    assert mixed.status_code == 200, mixed.json()
    body = mixed.json()
    assert len(body["items"]) == 1
    assert body["items"][0]["product_name"] == "First product"
    assert body["seller_subtotal"] == "20.00"
    assert body["can_manage_status"] is False
    assert (
        api.post(
            reverse(SELLER_STATUS, args=[mixed_number]),
            {"status": "confirmed"},
            format="json",
        ).status_code
        == 403
    )

    api.force_authenticate(customer)
    add_product(api, first, 1)
    single_number = checkout(api).json()["number"]

    api.force_authenticate(seller)
    single = api.get(reverse(SELLER_ORDER, args=[single_number]))
    assert single.status_code == 200, single.json()
    assert single.json()["can_manage_status"] is True
    update = api.post(
        reverse(SELLER_STATUS, args=[single_number]),
        {"status": "confirmed"},
        format="json",
    )
    assert update.status_code == 200, update.json()
    assert update.json()["status"] == "confirmed"

    listing = api.get(reverse(SELLER_ORDERS)).json()
    assert listing["count"] == 2


@pytest.mark.django_db
def test_admin_manages_order_status_and_permissions(
    api, customer, seller, admin, make_category, make_product
):
    product = make_product(
        seller=seller,
        category=make_category(name="Audio", slug="audio"),
    )
    set_stock(product, 5)
    api.force_authenticate(customer)
    add_product(api, product, 1)
    number = checkout(api).json()["number"]

    api.force_authenticate(customer)
    assert api.get(reverse(ADMIN_ORDERS)).status_code == 403

    api.force_authenticate(admin)
    listing = api.get(reverse(ADMIN_ORDERS))
    assert listing.status_code == 200
    assert listing.json()["count"] == 1
    assert api.get(reverse(ADMIN_ORDER, args=[number])).status_code == 200

    confirmed = api.post(
        reverse(ADMIN_STATUS, args=[number]),
        {"status": "confirmed"},
        format="json",
    )
    assert confirmed.status_code == 200, confirmed.json()

    skipped = api.post(
        reverse(ADMIN_STATUS, args=[number]),
        {"status": "delivered"},
        format="json",
    )
    assert skipped.status_code == 400

    for target in ("processing", "shipped", "delivered"):
        response = api.post(
            reverse(ADMIN_STATUS, args=[number]),
            {"status": target},
            format="json",
        )
        assert response.status_code == 200, response.json()
        assert response.json()["status"] == target

    final_cancel = api.post(
        reverse(ADMIN_STATUS, args=[number]),
        {"status": "cancelled"},
        format="json",
    )
    assert final_cancel.status_code == 400


@pytest.mark.django_db
def test_customer_order_filters_status_search_and_dates(api, customer):
    recent = Order.objects.create(
        number="SS-20261210-AAAAAA",
        user=customer,
        subtotal=Decimal("10.00"),
        total=Decimal("10.00"),
        **SHIPPING,
    )
    older = Order.objects.create(
        number="SS-20261201-BBBBBB",
        user=customer,
        subtotal=Decimal("20.00"),
        total=Decimal("20.00"),
        **SHIPPING,
    )
    older.placed_at = timezone.now() - timedelta(days=10)
    Order.objects.filter(pk=older.pk).update(placed_at=older.placed_at)
    api.force_authenticate(customer)

    by_status = api.get(reverse(ORDERS), {"status": "pending"})
    assert by_status.status_code == 200
    assert by_status.json()["count"] == 2

    by_search = api.get(reverse(ORDERS), {"q": "BBBBBB"})
    assert by_search.status_code == 200
    assert by_search.json()["count"] == 1
    assert by_search.json()["results"][0]["number"] == older.number

    cutoff = (timezone.localdate() - timedelta(days=5)).isoformat()
    by_date = api.get(reverse(ORDERS), {"date_from": cutoff})
    assert by_date.status_code == 200
    assert by_date.json()["count"] == 1
    assert by_date.json()["results"][0]["number"] == recent.number

    until = (timezone.localdate() - timedelta(days=5)).isoformat()
    older_only = api.get(reverse(ORDERS), {"date_to": until})
    assert older_only.status_code == 200
    assert older_only.json()["count"] == 1
    assert older_only.json()["results"][0]["number"] == older.number
