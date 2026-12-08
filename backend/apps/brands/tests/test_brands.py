"""Brand API tests."""
import pytest
from django.urls import reverse

LIST = "brands:brand-list"
DETAIL = "brands:brand-detail"


@pytest.mark.django_db
def test_admin_creates_brand_with_slug(api, admin):
    api.force_authenticate(admin)
    response = api.post(reverse(LIST), {"name": "Acme"}, format="json")

    assert response.status_code == 201
    assert response.json()["slug"] == "acme"


@pytest.mark.django_db
def test_duplicate_brand_name_gets_suffix(api, admin):
    api.force_authenticate(admin)
    api.post(reverse(LIST), {"name": "Acme"}, format="json")
    response = api.post(reverse(LIST), {"name": "Acme"}, format="json")

    assert response.status_code == 201
    assert response.json()["slug"] == "acme-2"


@pytest.mark.django_db
def test_anonymous_cannot_create_brand(api):
    response = api.post(reverse(LIST), {"name": "Acme"}, format="json")
    assert response.status_code == 401


@pytest.mark.django_db
def test_customer_cannot_create_brand(api, customer):
    api.force_authenticate(customer)
    response = api.post(reverse(LIST), {"name": "Acme"}, format="json")
    assert response.status_code == 403


@pytest.mark.django_db
def test_public_list_hides_inactive(api, make_brand):
    make_brand(name="Visible", slug="visible")
    make_brand(name="Hidden", slug="hidden", is_active=False)

    slugs = {brand["slug"] for brand in api.get(reverse(LIST)).json()}

    assert "visible" in slugs
    assert "hidden" not in slugs


@pytest.mark.django_db
def test_update_and_delete_brand(api, admin, make_brand):
    make_brand(name="Old", slug="old")
    api.force_authenticate(admin)

    patch = api.patch(reverse(DETAIL, args=["old"]), {"name": "New"}, format="json")
    assert patch.status_code == 200
    assert patch.json()["name"] == "New"

    assert api.delete(reverse(DETAIL, args=["old"])).status_code == 204


@pytest.mark.django_db
def test_delete_brand_nulls_product_brand(
    api, admin, seller, make_brand, make_category, make_product
):
    brand = make_brand(name="Acme", slug="acme")
    category = make_category(name="Gadgets", slug="gadgets")
    product = make_product(seller=seller, category=category, brand=brand)
    api.force_authenticate(admin)

    assert api.delete(reverse(DETAIL, args=["acme"])).status_code == 204

    product.refresh_from_db()
    assert product.brand is None
