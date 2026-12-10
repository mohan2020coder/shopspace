"""Cart API behavior and stock reservation tests."""
from decimal import Decimal

import pytest
from django.contrib.auth import get_user_model
from django.urls import reverse

from apps.inventory.models import Inventory

CART = "cart:cart-list"
ADD = "cart:cart-add-item"
ITEM = "cart:cart-item-detail"

User = get_user_model()


def set_stock(product, quantity: int = 10) -> Inventory:
    inventory = Inventory.objects.get(product=product)
    inventory.quantity = quantity
    inventory.save(update_fields=("quantity", "updated_at"))
    return inventory


def add_product(api, product, quantity=1):
    return api.post(
        reverse(ADD),
        {"product": product.slug, "quantity": quantity},
        format="json",
    )


@pytest.mark.django_db
def test_cart_requires_authentication(api, customer, seller, make_category, make_product):
    product = make_product(
        seller=seller,
        category=make_category(name="Mice", slug="mice"),
    )
    assert api.get(reverse(CART)).status_code == 401
    assert add_product(api, product).status_code == 401


@pytest.mark.django_db
def test_empty_cart_is_created_on_read(api, customer):
    api.force_authenticate(customer)

    response = api.get(reverse(CART))

    assert response.status_code == 200
    body = response.json()
    assert body["items"] == []
    assert body["item_count"] == 0
    assert body["distinct_item_count"] == 0
    assert body["totals"] == []


@pytest.mark.django_db
def test_add_item_reserves_stock_and_returns_totals(
    api, customer, seller, make_category, make_product
):
    product = make_product(
        seller=seller,
        category=make_category(name="Mice", slug="mice"),
        price=Decimal("49.50"),
    )
    inventory = set_stock(product, 10)
    api.force_authenticate(customer)

    response = add_product(api, product, 2)

    assert response.status_code == 201, response.json()
    body = response.json()
    assert body["item_count"] == 2
    assert body["distinct_item_count"] == 1
    assert body["items"][0]["quantity"] == 2
    assert body["items"][0]["line_total"] == "99.00"
    assert body["totals"] == [
        {
            "currency": "INR",
            "subtotal": "99.00",
            "discount": "0.00",
            "total": "99.00",
        }
    ]
    inventory.refresh_from_db()
    assert inventory.reserved_quantity == 2


@pytest.mark.django_db
def test_adding_same_product_increments_existing_line(
    api, customer, seller, make_category, make_product
):
    product = make_product(
        seller=seller,
        category=make_category(name="Mice", slug="mice"),
    )
    inventory = set_stock(product, 10)
    api.force_authenticate(customer)

    assert add_product(api, product, 2).status_code == 201
    response = add_product(api, product, 1)

    assert response.status_code == 201, response.json()
    body = response.json()
    assert body["distinct_item_count"] == 1
    assert body["items"][0]["quantity"] == 3
    inventory.refresh_from_db()
    assert inventory.reserved_quantity == 3


@pytest.mark.django_db
def test_add_rejects_insufficient_stock_without_partial_write(
    api, customer, seller, make_category, make_product
):
    product = make_product(
        seller=seller,
        category=make_category(name="Mice", slug="mice"),
    )
    inventory = set_stock(product, 1)
    api.force_authenticate(customer)

    response = add_product(api, product, 2)

    assert response.status_code == 400
    inventory.refresh_from_db()
    assert inventory.reserved_quantity == 0
    assert api.get(reverse(CART)).json()["items"] == []


@pytest.mark.django_db
def test_update_quantity_reserves_and_releases_delta(
    api, customer, seller, make_category, make_product
):
    product = make_product(
        seller=seller,
        category=make_category(name="Mice", slug="mice"),
    )
    inventory = set_stock(product, 10)
    api.force_authenticate(customer)
    item_id = add_product(api, product, 1).json()["items"][0]["id"]

    increase = api.patch(
        reverse(ITEM, args=[item_id]), {"quantity": 3}, format="json"
    )
    assert increase.status_code == 200, increase.json()
    assert increase.json()["items"][0]["quantity"] == 3
    inventory.refresh_from_db()
    assert inventory.reserved_quantity == 3

    decrease = api.patch(
        reverse(ITEM, args=[item_id]), {"quantity": 2}, format="json"
    )
    assert decrease.status_code == 200, decrease.json()
    inventory.refresh_from_db()
    assert inventory.reserved_quantity == 2

    invalid = api.patch(
        reverse(ITEM, args=[item_id]), {"quantity": 0}, format="json"
    )
    assert invalid.status_code == 400


@pytest.mark.django_db
def test_remove_and_clear_release_reserved_stock(
    api, customer, seller, make_category, make_product
):
    first = make_product(
        seller=seller,
        category=make_category(name="Mice", slug="mice"),
    )
    second = make_product(
        seller=seller,
        category=make_category(name="Keyboards", slug="keyboards"),
    )
    first_inventory = set_stock(first, 10)
    second_inventory = set_stock(second, 10)
    api.force_authenticate(customer)

    first_item = add_product(api, first, 2).json()["items"][0]["id"]
    add_product(api, second, 3)

    removed = api.delete(reverse(ITEM, args=[first_item]))
    assert removed.status_code == 200, removed.json()
    assert removed.json()["item_count"] == 3
    first_inventory.refresh_from_db()
    second_inventory.refresh_from_db()
    assert first_inventory.reserved_quantity == 0
    assert second_inventory.reserved_quantity == 3

    cleared = api.delete(reverse(CART))
    assert cleared.status_code == 204
    second_inventory.refresh_from_db()
    assert second_inventory.reserved_quantity == 0


@pytest.mark.django_db
def test_cart_item_ownership_is_enforced(
    api, customer, seller, make_category, make_product, password
):
    product = make_product(
        seller=seller,
        category=make_category(name="Mice", slug="mice"),
    )
    set_stock(product, 10)
    api.force_authenticate(customer)
    item_id = add_product(api, product, 1).json()["items"][0]["id"]

    other = User.objects.create_user(
        email="other.customer@example.com",
        password=password,
    )
    api.force_authenticate(other)

    assert (
        api.patch(
            reverse(ITEM, args=[item_id]), {"quantity": 2}, format="json"
        ).status_code
        == 404
    )
    assert api.delete(reverse(ITEM, args=[item_id])).status_code == 404
    assert api.get(reverse(CART)).json()["items"] == []


@pytest.mark.django_db
def test_cart_prevents_two_users_from_reserving_the_same_last_unit(
    api, customer, seller, make_category, make_product, password
):
    product = make_product(
        seller=seller,
        category=make_category(name="Mice", slug="mice"),
    )
    set_stock(product, 1)
    other = User.objects.create_user(
        email="other.customer@example.com",
        password=password,
    )

    api.force_authenticate(customer)
    assert add_product(api, product, 1).status_code == 201

    api.force_authenticate(other)
    response = add_product(api, product, 1)
    assert response.status_code == 400
    assert api.get(reverse(CART)).json()["items"] == []


@pytest.mark.django_db
def test_inactive_product_cannot_be_added(
    api, customer, seller, make_category, make_product
):
    product = make_product(
        seller=seller,
        category=make_category(name="Mice", slug="mice"),
        status="draft",
    )
    set_stock(product, 10)
    api.force_authenticate(customer)

    response = add_product(api, product, 1)

    assert response.status_code == 400
    assert "product" in response.json()
