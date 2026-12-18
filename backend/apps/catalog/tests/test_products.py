"""Product catalog API tests."""
from decimal import Decimal

import pytest
from django.urls import reverse

from apps.catalog.models import Product

LIST = "catalog:product-list"
DETAIL = "catalog:product-detail"


def product_payload(seller, category, **overrides):
    payload = {
        "seller": seller.pk,
        "category": category.slug,
        "name": "Wireless Mouse",
        "sku": "WM-001",
        "short_description": "Ergonomic mouse",
        "description": "A comfortable wireless mouse.",
        "price": "49.99",
        "compare_at_price": "79.99",
        "status": "active",
        "images": [
            {
                "image_url": "https://example.com/mouse-1.jpg",
                "alt_text": "front",
                "is_primary": False,
            },
            {
                "image_url": "https://example.com/mouse-2.jpg",
                "alt_text": "side",
                "is_primary": True,
            },
        ],
    }
    payload.update(overrides)
    return payload


@pytest.mark.django_db
def test_admin_creates_product_with_images(api, admin, seller, make_category):
    category = make_category(name="Mice", slug="mice")
    api.force_authenticate(admin)

    response = api.post(
        reverse(LIST), product_payload(seller, category), format="json"
    )

    assert response.status_code == 201, response.json()
    body = response.json()
    assert body["slug"] == "wireless-mouse"
    assert body["seller"]["id"] == seller.pk
    assert body["seller"]["email"] == seller.email
    assert body["seller"]["store_name"] == "seller.shop"
    assert body["seller"]["store_slug"] == "sellershop"
    assert len(body["images"]) == 2
    assert len([i for i in body["images"] if i["is_primary"]]) == 1
    assert body["primary_image"]["image_url"].endswith("mouse-2.jpg")


@pytest.mark.django_db
def test_anonymous_cannot_create_product(api, seller, make_category):
    category = make_category(name="Mice", slug="mice")
    response = api.post(
        reverse(LIST), product_payload(seller, category), format="json"
    )
    assert response.status_code == 401


@pytest.mark.django_db
def test_seller_creates_product_under_own_account(
    api, seller, other_seller, make_category
):
    category = make_category(name="Mice", slug="mice")
    api.force_authenticate(seller)
    payload = product_payload(
        other_seller,
        category,
        name="Seller Mouse",
        sku="SM-001",
        status="draft",  # sellers cannot publish directly
    )

    response = api.post(reverse(LIST), payload, format="json")

    assert response.status_code == 201, response.json()
    body = response.json()
    assert body["seller"]["id"] == seller.pk
    assert body["seller"]["email"] == seller.email
    assert body["status"] == "draft"
    assert Product.objects.get(slug=body["slug"]).seller_id == seller.pk


@pytest.mark.django_db
def test_seller_cannot_publish_product_directly(api, seller, make_category):
    category = make_category(name="Mice", slug="mice")
    api.force_authenticate(seller)
    payload = product_payload(seller, category, name="Seller Publish", sku="SP-001", status="active")

    response = api.post(reverse(LIST), payload, format="json")

    assert response.status_code == 400
    assert "status" in response.json()


@pytest.mark.django_db
def test_seller_cannot_set_featured_flag(api, seller, make_category):
    category = make_category(name="Mice", slug="mice")
    api.force_authenticate(seller)
    payload = product_payload(
        seller,
        category,
        name="Seller Featured",
        sku="SF-001",
        status="draft",
        is_featured=True,
    )

    response = api.post(reverse(LIST), payload, format="json")

    assert response.status_code == 201, response.json()
    body = response.json()
    assert body["is_featured"] is False
    product = Product.objects.get(slug=body["slug"])
    assert product.is_featured is False

    patch = api.patch(
        reverse(DETAIL, args=[product.slug]),
        {"is_featured": True},
        format="json",
    )
    assert patch.status_code == 200, patch.json()
    product.refresh_from_db()
    assert product.is_featured is False


@pytest.mark.django_db
def test_admin_can_feature_product(api, admin, seller, make_category):
    category = make_category(name="Mice", slug="mice")
    api.force_authenticate(admin)
    created = api.post(
        reverse(LIST), product_payload(seller, category), format="json"
    )
    assert created.status_code == 201, created.json()

    response = api.patch(
        reverse(DETAIL, args=[created.json()["slug"]]),
        {"is_featured": True},
        format="json",
    )

    assert response.status_code == 200, response.json()
    assert response.json()["is_featured"] is True


@pytest.mark.django_db
def test_suspended_seller_cannot_create_product(api, seller, make_category):
    category = make_category(name="Mice", slug="mice")
    profile = seller.seller_profile
    profile.status = "suspended"
    profile.save()
    api.force_authenticate(seller)

    response = api.post(
        reverse(LIST), product_payload(seller, category), format="json"
    )

    assert response.status_code == 403


@pytest.mark.django_db
def test_duplicate_sku_per_seller_rejected(api, admin, seller, make_category):
    category = make_category(name="Mice", slug="mice")
    api.force_authenticate(admin)
    assert (
        api.post(
            reverse(LIST), product_payload(seller, category), format="json"
        ).status_code
        == 201
    )

    duplicate = product_payload(seller, category, name="Mouse Two")
    response = api.post(reverse(LIST), duplicate, format="json")

    assert response.status_code == 400
    assert "sku" in response.json()


@pytest.mark.django_db
def test_same_sku_allowed_for_different_sellers(
    api, admin, seller, other_seller, make_category
):
    category = make_category(name="Mice", slug="mice")
    api.force_authenticate(admin)
    assert (
        api.post(
            reverse(LIST), product_payload(seller, category), format="json"
        ).status_code
        == 201
    )

    other = product_payload(other_seller, category, name="Other Mouse")
    assert api.post(reverse(LIST), other, format="json").status_code == 201


@pytest.mark.django_db
def test_compare_at_below_price_rejected(api, admin, seller, make_category):
    category = make_category(name="Mice", slug="mice")
    api.force_authenticate(admin)
    payload = product_payload(seller, category, compare_at_price="10.00")

    response = api.post(reverse(LIST), payload, format="json")

    assert response.status_code == 400
    assert "compare_at_price" in response.json()


@pytest.mark.django_db
def test_zero_price_rejected(api, admin, seller, make_category):
    category = make_category(name="Mice", slug="mice")
    api.force_authenticate(admin)
    payload = product_payload(seller, category, price="0.00", compare_at_price=None)

    response = api.post(reverse(LIST), payload, format="json")

    assert response.status_code == 400
    assert "price" in response.json()


@pytest.mark.django_db
def test_public_list_only_active(api, seller, make_category, make_product):
    category = make_category(name="Gadgets", slug="gadgets")
    make_product(
        seller=seller, category=category, name="Active Item", slug="active-item"
    )
    make_product(
        seller=seller,
        category=category,
        name="Draft Item",
        slug="draft-item",
        status=Product.Status.DRAFT,
    )

    body = api.get(reverse(LIST)).json()

    slugs = {product["slug"] for product in body["results"]}
    assert slugs == {"active-item"}
    assert body["count"] == 1


@pytest.mark.django_db
def test_admin_list_includes_drafts(api, admin, seller, make_category, make_product):
    category = make_category(name="Gadgets", slug="gadgets")
    make_product(
        seller=seller, category=category, name="Active Item", slug="active-item"
    )
    make_product(
        seller=seller,
        category=category,
        name="Draft Item",
        slug="draft-item",
        status=Product.Status.DRAFT,
    )
    api.force_authenticate(admin)

    body = api.get(reverse(LIST)).json()

    slugs = {product["slug"] for product in body["results"]}
    assert slugs == {"active-item", "draft-item"}


@pytest.mark.django_db
def test_filter_by_category_includes_descendants(
    api, seller, make_category, make_product
):
    root = make_category(name="Electronics", slug="electronics")
    child = make_category(name="Mice", slug="mice", parent=root)
    make_product(seller=seller, category=root, name="USB Hub", slug="usb-hub")
    make_product(seller=seller, category=child, name="Mouse", slug="mouse")

    body = api.get(reverse(LIST), {"category": "electronics"}).json()

    assert {product["slug"] for product in body["results"]} == {
        "usb-hub",
        "mouse",
    }


@pytest.mark.django_db
def test_filter_by_brand_price_search_featured(
    api, seller, make_brand, make_category, make_product
):
    brand = make_brand(name="Acme", slug="acme")
    category = make_category(name="Gadgets", slug="gadgets")
    make_product(
        seller=seller,
        category=category,
        brand=brand,
        name="Cheap Widget",
        slug="cheap",
        price=Decimal("50.00"),
        is_featured=True,
    )
    make_product(
        seller=seller,
        category=category,
        name="Expensive Gadget",
        slug="expensive",
        price=Decimal("150.00"),
    )

    by_brand = api.get(reverse(LIST), {"brand": "acme"}).json()["results"]
    assert {p["slug"] for p in by_brand} == {"cheap"}

    by_price = api.get(reverse(LIST), {"min_price": "100"}).json()["results"]
    assert {p["slug"] for p in by_price} == {"expensive"}

    by_search = api.get(reverse(LIST), {"q": "widget"}).json()["results"]
    assert {p["slug"] for p in by_search} == {"cheap"}

    featured = api.get(reverse(LIST), {"featured": "true"}).json()["results"]
    assert {p["slug"] for p in featured} == {"cheap"}


@pytest.mark.django_db
def test_draft_hidden_from_public_but_visible_to_admin(
    api, admin, seller, make_category, make_product
):
    category = make_category(name="Gadgets", slug="gadgets")
    make_product(
        seller=seller,
        category=category,
        name="Secret Item",
        slug="secret-item",
        status=Product.Status.DRAFT,
    )

    assert api.get(reverse(DETAIL, args=["secret-item"])).status_code == 404

    api.force_authenticate(admin)
    assert api.get(reverse(DETAIL, args=["secret-item"])).status_code == 200


@pytest.mark.django_db
def test_public_can_read_active_detail(
    api, seller, make_category, make_product
):
    category = make_category(name="Gadgets", slug="gadgets")
    make_product(
        seller=seller, category=category, name="Public Item", slug="public-item"
    )

    response = api.get(reverse(DETAIL, args=["public-item"]))

    assert response.status_code == 200
    assert response.json()["slug"] == "public-item"


@pytest.mark.django_db
def test_update_product_partial_and_replace_images(
    api, admin, seller, make_category, make_product
):
    category = make_category(name="Gadgets", slug="gadgets")
    make_product(
        seller=seller,
        category=category,
        name="Old Product",
        slug="old-product",
        sku="OLD-1",
        price=Decimal("10.00"),
    )
    api.force_authenticate(admin)

    response = api.patch(
        reverse(DETAIL, args=["old-product"]),
        {
            "price": "25.00",
            "images": [
                {
                    "image_url": "https://example.com/new.jpg",
                    "is_primary": True,
                }
            ],
        },
        format="json",
    )

    assert response.status_code == 200, response.json()
    body = response.json()
    assert body["price"] == "25.00"
    assert len(body["images"]) == 1
    assert body["images"][0]["image_url"] == "https://example.com/new.jpg"


@pytest.mark.django_db
def test_admin_deletes_product(
    api, admin, seller, make_category, make_product
):
    category = make_category(name="Gadgets", slug="gadgets")
    product = make_product(
        seller=seller, category=category, name="Delete Me", slug="delete-me"
    )
    api.force_authenticate(admin)

    assert api.delete(reverse(DETAIL, args=["delete-me"])).status_code == 204
    assert not Product.objects.filter(pk=product.pk).exists()


@pytest.mark.django_db
def test_seller_can_update_and_delete_own_product(
    api, seller, make_category, make_product
):
    category = make_category(name="Gadgets", slug="gadgets")
    make_product(
        seller=seller,
        category=category,
        name="Mine",
        slug="mine",
        sku="MINE-1",
        status=Product.Status.DRAFT,
    )
    api.force_authenticate(seller)

    updated = api.patch(
        reverse(DETAIL, args=["mine"]), {"price": "75.00"}, format="json"
    )
    assert updated.status_code == 200, updated.json()
    assert updated.json()["price"] == "75.00"

    assert api.delete(reverse(DETAIL, args=["mine"])).status_code == 204


@pytest.mark.django_db
def test_seller_cannot_manage_other_sellers_product(
    api, seller, other_seller, make_category, make_product
):
    category = make_category(name="Gadgets", slug="gadgets")
    make_product(
        seller=other_seller, category=category, name="Theirs", slug="theirs"
    )
    api.force_authenticate(seller)

    assert (
        api.patch(
            reverse(DETAIL, args=["theirs"]),
            {"price": "1.00"},
            format="json",
        ).status_code
        == 403
    )
    assert api.delete(reverse(DETAIL, args=["theirs"])).status_code == 403


@pytest.mark.django_db
def test_seller_mine_list_includes_own_drafts(
    api, seller, other_seller, make_category, make_product
):
    category = make_category(name="Gadgets", slug="gadgets")
    make_product(
        seller=seller, category=category, name="My Active", slug="my-active"
    )
    make_product(
        seller=seller,
        category=category,
        name="My Draft",
        slug="my-draft",
        status=Product.Status.DRAFT,
    )
    make_product(
        seller=other_seller,
        category=category,
        name="Their Active",
        slug="their-active",
    )
    api.force_authenticate(seller)

    body = api.get(reverse(LIST), {"mine": "true"}).json()

    assert {p["slug"] for p in body["results"]} == {"my-active", "my-draft"}


@pytest.mark.django_db
def test_customer_cannot_delete_product(
    api, customer, seller, make_category, make_product
):
    category = make_category(name="Gadgets", slug="gadgets")
    make_product(seller=seller, category=category, name="Safe", slug="safe")
    api.force_authenticate(customer)

    assert api.delete(reverse(DETAIL, args=["safe"])).status_code == 403


@pytest.mark.django_db
def test_product_search_matches_brand_and_category_and_ranks_name_first(
    api, seller, make_category, make_brand, make_product
):
    audio = make_category(name="Audio", slug="audio")
    other = make_category(name="Other", slug="other")
    acme = make_brand(name="AcmeSound", slug="acmesound")
    make_product(seller=seller, category=other, brand=acme, name="Plain speaker", slug="plain-speaker", sku="SPK-1")
    make_product(seller=seller, category=audio, name="AcmeSound Buds", slug="acmesound-buds", sku="BUD-1")
    make_product(seller=seller, category=other, name="Travel case", slug="travel-case", sku="CASE-1", description="Fits AcmeSound buds")

    body = api.get(reverse(LIST), {"q": "AcmeSound"}).json()
    slugs = [p["slug"] for p in body["results"]]
    assert slugs[0] == "acmesound-buds"
    assert "plain-speaker" in slugs
    assert "travel-case" in slugs


@pytest.mark.django_db
def test_product_suggestions_endpoint(api, seller, make_category, make_brand, make_product):
    audio = make_category(name="Audio", slug="audio")
    acme = make_brand(name="Acme", slug="acme")
    make_product(seller=seller, category=audio, brand=acme, name="Acme Headphones", slug="acme-headphones", sku="HP-1")

    resp = api.get("/api/products/suggestions/?q=acm")
    assert resp.status_code == 200
    body = resp.json()
    assert body["query"] == "acm"
    assert any(p["slug"] == "acme-headphones" for p in body["products"])
    assert any(c["slug"] == "audio" for c in body["categories"]) or any(b["slug"] == "acme" for b in body["brands"])

