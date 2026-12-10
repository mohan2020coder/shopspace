"""Promotion, coupon, and promotion-aware cart pricing tests."""
from datetime import timedelta
from decimal import Decimal

import pytest
from django.urls import reverse
from django.utils import timezone

from apps.inventory.models import Inventory
from apps.promotions.models import Coupon, Promotion

PROMOTIONS = "promotions:promotion-list"
PROMOTION = "promotions:promotion-detail"
COUPONS = "promotions:coupon-list"
COUPON = "promotions:coupon-detail"
CART = "cart:cart-list"
CART_ADD = "cart:cart-add-item"
CART_COUPON = "cart:cart-coupon"
PRODUCT = "catalog:product-detail"


def set_stock(product, quantity: int = 10) -> Inventory:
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


def make_promotion(**kwargs) -> Promotion:
    defaults = {
        "name": "Test promotion",
        "slug": "test-promotion",
        "discount_type": Promotion.DiscountType.PERCENTAGE,
        "value": Decimal("10.00"),
        "scope": Promotion.Scope.ALL,
        "is_active": True,
    }
    defaults.update(kwargs)
    return Promotion.objects.create(**defaults)


def make_coupon(**kwargs) -> Coupon:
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
def test_only_admins_can_manage_promotions_and_coupons(api, admin, customer):
    api.force_authenticate(customer)
    assert api.get(reverse(PROMOTIONS)).status_code == 403
    assert api.get(reverse(COUPONS)).status_code == 403

    api.force_authenticate(admin)
    promotion = api.post(
        reverse(PROMOTIONS),
        {
            "name": "Store-wide 10% off",
            "discount_type": "percentage",
            "value": "10.00",
            "scope": "all",
            "is_active": True,
        },
        format="json",
    )
    assert promotion.status_code == 201, promotion.json()
    assert promotion.json()["slug"] == "store-wide-10-off"
    assert promotion.json()["target_label"] == "Entire store"

    coupon = api.post(
        reverse(COUPONS),
        {
            "code": " save10 ",
            "discount_type": "percentage",
            "value": "10.00",
            "currency": "inr",
            "min_order_amount": "50.00",
        },
        format="json",
    )
    assert coupon.status_code == 201, coupon.json()
    assert coupon.json()["code"] == "SAVE10"
    assert coupon.json()["currency"] == "INR"

    detail = api.patch(
        reverse(PROMOTION, args=[promotion.json()["slug"]]),
        {"priority": 4},
        format="json",
    )
    assert detail.status_code == 200, detail.json()
    assert detail.json()["priority"] == 4

    removed = api.delete(reverse(COUPON, args=[coupon.json()["id"]]))
    assert removed.status_code == 204


@pytest.mark.django_db
def test_promotion_scope_requires_matching_target(api, admin):
    api.force_authenticate(admin)
    response = api.post(
        reverse(PROMOTIONS),
        {
            "name": "Category sale",
            "discount_type": "percentage",
            "value": "10.00",
            "scope": "category",
        },
        format="json",
    )
    assert response.status_code == 400
    assert "category" in response.json()


@pytest.mark.django_db
def test_product_api_uses_best_single_promotion(
    api,
    seller,
    make_category,
    make_product,
):
    category = make_category(name="Audio", slug="audio")
    product = make_product(
        seller=seller,
        category=category,
        price=Decimal("100.00"),
    )
    make_promotion(
        name="Product 10%",
        slug="product-10",
        scope=Promotion.Scope.PRODUCT,
        product=product,
        value=Decimal("10.00"),
        priority=5,
    )
    make_promotion(
        name="Store fixed 15",
        slug="store-fixed-15",
        scope=Promotion.Scope.ALL,
        discount_type=Promotion.DiscountType.FIXED,
        value=Decimal("15.00"),
        priority=1,
    )

    response = api.get(reverse(PRODUCT, args=[product.slug]))

    assert response.status_code == 200
    body = response.json()
    assert body["price"] == "100.00"
    assert body["effective_price"] == "85.00"
    assert body["discount_amount"] == "15.00"
    assert body["discount_percent"] == 15
    assert body["promotion"]["name"] == "Store fixed 15"


@pytest.mark.django_db
def test_inactive_and_expired_promotions_are_ignored(
    api,
    seller,
    make_category,
    make_product,
):
    category = make_category(name="Audio", slug="audio")
    product = make_product(
        seller=seller,
        category=category,
        price=Decimal("100.00"),
    )
    make_promotion(
        name="Inactive",
        slug="inactive",
        value=Decimal("20.00"),
        is_active=False,
    )
    make_promotion(
        name="Expired",
        slug="expired",
        value=Decimal("30.00"),
        ends_at=timezone.now() - timedelta(days=1),
    )

    body = api.get(reverse(PRODUCT, args=[product.slug])).json()

    assert body["effective_price"] == "100.00"
    assert body["discount_amount"] == "0.00"
    assert body["discount_percent"] == 0
    assert body["promotion"] is None


@pytest.mark.django_db
def test_category_and_brand_promotions_match_products(
    api,
    seller,
    make_category,
    make_brand,
    make_product,
):
    category = make_category(name="Audio", slug="audio")
    brand = make_brand(name="Acme", slug="acme")
    product = make_product(
        seller=seller,
        category=category,
        brand=brand,
        price=Decimal("100.00"),
    )
    make_promotion(
        name="Category 20",
        slug="category-20",
        scope=Promotion.Scope.CATEGORY,
        category=category,
        value=Decimal("20.00"),
    )
    make_promotion(
        name="Brand fixed 5",
        slug="brand-fixed-5",
        scope=Promotion.Scope.BRAND,
        brand=brand,
        discount_type=Promotion.DiscountType.FIXED,
        value=Decimal("5.00"),
        priority=10,
    )

    body = api.get(reverse(PRODUCT, args=[product.slug])).json()

    assert body["effective_price"] == "80.00"
    assert body["discount_amount"] == "20.00"
    assert body["promotion"]["name"] == "Category 20"


@pytest.mark.django_db
def test_coupon_applies_after_automatic_discount(
    api,
    customer,
    seller,
    make_category,
    make_product,
):
    category = make_category(name="Audio", slug="audio")
    product = make_product(
        seller=seller,
        category=category,
        price=Decimal("100.00"),
    )
    set_stock(product, 10)
    make_promotion(
        name="Product 10%",
        slug="product-10",
        scope=Promotion.Scope.PRODUCT,
        product=product,
        value=Decimal("10.00"),
    )
    make_coupon(
        code="SAVE20",
        value=Decimal("20.00"),
        min_order_amount=Decimal("50.00"),
    )
    api.force_authenticate(customer)
    assert add_product(api, product, 2).status_code == 201

    response = api.post(
        reverse(CART_COUPON),
        {"code": " save20 "},
        format="json",
    )

    assert response.status_code == 200, response.json()
    body = response.json()
    assert body["coupon"]["code"] == "SAVE20"
    assert body["coupon"]["applied"] is True
    assert body["coupon"]["discount_amount"] == "36.00"
    assert body["coupon_message"] is None
    assert body["items"][0]["unit_price"] == "90.00"
    assert body["items"][0]["line_subtotal"] == "200.00"
    assert body["items"][0]["discount_amount"] == "20.00"
    assert body["items"][0]["line_total"] == "180.00"
    assert body["totals"] == [
        {
            "currency": "INR",
            "subtotal": "200.00",
            "discount": "56.00",
            "total": "144.00",
        }
    ]

    removed = api.delete(reverse(CART_COUPON))
    assert removed.status_code == 200
    assert removed.json()["coupon"] is None
    assert removed.json()["totals"] == [
        {
            "currency": "INR",
            "subtotal": "200.00",
            "discount": "20.00",
            "total": "180.00",
        }
    ]


@pytest.mark.django_db
def test_coupon_rejects_invalid_and_below_minimum_orders(
    api,
    customer,
    seller,
    make_category,
    make_product,
):
    category = make_category(name="Audio", slug="audio")
    product = make_product(
        seller=seller,
        category=category,
        price=Decimal("20.00"),
    )
    set_stock(product, 10)
    make_coupon(
        code="BIGORDER",
        value=Decimal("10.00"),
        min_order_amount=Decimal("50.00"),
    )
    api.force_authenticate(customer)
    assert add_product(api, product).status_code == 201

    invalid = api.post(
        reverse(CART_COUPON),
        {"code": "NOPE"},
        format="json",
    )
    assert invalid.status_code == 400
    assert "code" in invalid.json()

    below_min = api.post(
        reverse(CART_COUPON),
        {"code": "BIGORDER"},
        format="json",
    )
    assert below_min.status_code == 400
    assert "Spend at least" in below_min.json()["code"]

    cart = api.get(reverse(CART)).json()
    assert cart["coupon"] is None
    assert cart["totals"][0]["discount"] == "0.00"


@pytest.mark.django_db
def test_expired_coupon_is_rejected_and_clear_removes_coupon(
    api,
    customer,
    seller,
    make_category,
    make_product,
):
    category = make_category(name="Audio", slug="audio")
    product = make_product(
        seller=seller,
        category=category,
        price=Decimal("100.00"),
    )
    set_stock(product, 10)
    expired = make_coupon(
        code="EXPIRED",
        ends_at=timezone.now() - timedelta(days=1),
    )
    valid = make_coupon(code="VALID", value=Decimal("5.00"))
    api.force_authenticate(customer)
    assert add_product(api, product).status_code == 201

    rejected = api.post(
        reverse(CART_COUPON),
        {"code": expired.code},
        format="json",
    )
    assert rejected.status_code == 400
    assert "expired" in rejected.json()["code"].lower()

    applied = api.post(
        reverse(CART_COUPON),
        {"code": valid.code},
        format="json",
    )
    assert applied.status_code == 200
    assert applied.json()["coupon"]["code"] == "VALID"

    cleared = api.delete(reverse(CART))
    assert cleared.status_code == 204
    cart = api.get(reverse(CART)).json()
    assert cart["coupon"] is None
    assert cart["coupon_message"] is None
    assert cart["totals"] == []
