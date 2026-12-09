"""Wishlist API tests."""
import pytest
from django.contrib.auth import get_user_model
from django.urls import reverse

LIST = "wishlist:wishlist-list"
DETAIL = "wishlist:wishlist-detail"

User = get_user_model()


def add_product(api, product):
    return api.post(
        reverse(LIST),
        {"product": product.slug},
        format="json",
    )


@pytest.mark.django_db
def test_wishlist_requires_authentication(api, seller, make_category, make_product):
    product = make_product(
        seller=seller,
        category=make_category(name="Mice", slug="mice"),
    )
    assert api.get(reverse(LIST)).status_code == 401
    assert add_product(api, product).status_code == 401


@pytest.mark.django_db
def test_add_list_and_remove_wishlist_item(
    api, customer, seller, make_category, make_product
):
    product = make_product(
        seller=seller,
        category=make_category(name="Mice", slug="mice"),
    )
    api.force_authenticate(customer)

    created = add_product(api, product)
    assert created.status_code == 201, created.json()
    assert created.json()["product"]["slug"] == product.slug

    listing = api.get(reverse(LIST))
    assert listing.status_code == 200
    assert [item["product"]["slug"] for item in listing.json()] == [product.slug]

    removed = api.delete(reverse(DETAIL, args=[product.slug]))
    assert removed.status_code == 204
    assert api.get(reverse(LIST)).json() == []


@pytest.mark.django_db
def test_duplicate_wishlist_add_is_idempotent(
    api, customer, seller, make_category, make_product
):
    product = make_product(
        seller=seller,
        category=make_category(name="Mice", slug="mice"),
    )
    api.force_authenticate(customer)

    first = add_product(api, product)
    second = add_product(api, product)

    assert first.status_code == 201
    assert second.status_code == 200
    assert first.json()["id"] == second.json()["id"]
    assert len(api.get(reverse(LIST)).json()) == 1


@pytest.mark.django_db
def test_wishlist_is_private_per_user(
    api, customer, seller, make_category, make_product, password
):
    product = make_product(
        seller=seller,
        category=make_category(name="Mice", slug="mice"),
    )
    api.force_authenticate(customer)
    assert add_product(api, product).status_code == 201

    other = User.objects.create_user(
        email="other.customer@example.com",
        password=password,
    )
    api.force_authenticate(other)

    assert api.get(reverse(LIST)).json() == []
    assert api.delete(reverse(DETAIL, args=[product.slug])).status_code == 404


@pytest.mark.django_db
def test_inactive_product_cannot_be_wishlisted(
    api, customer, seller, make_category, make_product
):
    product = make_product(
        seller=seller,
        category=make_category(name="Mice", slug="mice"),
        status="archived",
    )
    api.force_authenticate(customer)

    response = add_product(api, product)

    assert response.status_code == 400
    assert "product" in response.json()
