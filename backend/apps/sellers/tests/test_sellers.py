"""Seller onboarding and storefront API tests."""
import pytest
from django.urls import reverse

from apps.catalog.models import Product
from apps.sellers.models import SellerProfile
from apps.sellers.services import set_status

LIST = "sellers:seller-list"
DETAIL = "sellers:seller-detail"
APPLY = "sellers:seller-apply"
ME = "sellers:seller-me"
MANAGE = "sellers:seller-manage"


def test_seller_account_gets_approved_store(seller):
    profile = seller.seller_profile

    assert profile.status == SellerProfile.Status.APPROVED
    assert profile.slug
    assert profile.support_email == seller.email


@pytest.mark.django_db
def test_public_list_and_detail_only_show_approved(api, admin, seller, other_seller):
    set_status(other_seller.seller_profile, SellerProfile.Status.SUSPENDED)

    public = api.get(reverse(LIST)).json()
    assert {store["slug"] for store in public} == {seller.seller_profile.slug}

    hidden = api.get(reverse(DETAIL, args=[other_seller.seller_profile.slug]))
    assert hidden.status_code == 404

    api.force_authenticate(admin)
    visible = api.get(reverse(DETAIL, args=[other_seller.seller_profile.slug]))
    assert visible.status_code == 200
    assert visible.json()["status"] == SellerProfile.Status.SUSPENDED


@pytest.mark.django_db
def test_customer_applies_and_remains_customer(api, customer):
    api.force_authenticate(customer)

    response = api.post(
        reverse(APPLY),
        {
            "store_name": "Customer Goods",
            "slug": "customer-goods",
            "tagline": "Handmade things",
        },
        format="json",
    )

    assert response.status_code == 201, response.json()
    body = response.json()
    assert body["status"] == SellerProfile.Status.PENDING
    assert body["user"]["id"] == customer.pk
    customer.refresh_from_db()
    assert customer.role == "customer"

    duplicate = api.post(
        reverse(APPLY), {"store_name": "Customer Goods"}, format="json"
    )
    assert duplicate.status_code == 400
    assert "detail" in duplicate.json()

    public = api.get(reverse(LIST)).json()
    assert all(store["slug"] != "customer-goods" for store in public)


@pytest.mark.django_db
def test_apply_requires_store_name_and_unique_slug(api, customer, seller):
    api.force_authenticate(customer)

    missing = api.post(reverse(APPLY), {}, format="json")
    assert missing.status_code == 400
    assert "store_name" in missing.json()

    clash = api.post(
        reverse(APPLY),
        {
            "store_name": "Copycat",
            "slug": seller.seller_profile.slug,
        },
        format="json",
    )
    assert clash.status_code == 400
    assert "slug" in clash.json()


@pytest.mark.django_db
def test_admin_approval_promotes_customer(api, admin, customer):
    api.force_authenticate(customer)
    application = api.post(
        reverse(APPLY), {"store_name": "New Shop"}, format="json"
    )
    assert application.status_code == 201
    slug = application.json()["slug"]

    api.force_authenticate(admin)
    approved = api.patch(
        reverse(MANAGE, args=[slug]),
        {"status": SellerProfile.Status.APPROVED},
        format="json",
    )

    assert approved.status_code == 200, approved.json()
    assert approved.json()["status"] == SellerProfile.Status.APPROVED
    assert approved.json()["approved_at"] is not None
    customer.refresh_from_db()
    assert customer.role == "seller"
    assert customer.seller_profile.slug == slug


@pytest.mark.django_db
def test_suspension_archives_active_products(
    api, admin, seller, make_category, make_product
):
    category = make_category(name="Gadgets", slug="gadgets")
    product = make_product(
        seller=seller, category=category, name="Live", slug="live"
    )

    api.force_authenticate(admin)
    response = api.patch(
        reverse(MANAGE, args=[seller.seller_profile.slug]),
        {"status": SellerProfile.Status.SUSPENDED},
        format="json",
    )

    assert response.status_code == 200, response.json()
    product.refresh_from_db()
    assert product.status == Product.Status.ARCHIVED
    seller.refresh_from_db()
    assert seller.role == "seller"


@pytest.mark.django_db
def test_seller_reads_and_updates_own_store(api, seller):
    api.force_authenticate(seller)

    current = api.get(reverse(ME))
    assert current.status_code == 200
    assert current.json()["user"]["id"] == seller.pk

    updated = api.patch(
        reverse(ME),
        {
            "store_name": "Renamed Store",
            "slug": "renamed-store",
            "tagline": "Better things",
            "status": SellerProfile.Status.SUSPENDED,
        },
        format="json",
    )

    assert updated.status_code == 200, updated.json()
    body = updated.json()
    assert body["store_name"] == "Renamed Store"
    assert body["slug"] == "renamed-store"
    assert body["status"] == SellerProfile.Status.APPROVED
    seller.refresh_from_db()
    assert seller.seller_profile.store_name == "Renamed Store"


@pytest.mark.django_db
def test_customer_cannot_read_seller_me(api, customer):
    api.force_authenticate(customer)
    assert api.get(reverse(ME)).status_code == 403


@pytest.mark.django_db
def test_anonymous_cannot_apply(api):
    assert (
        api.post(reverse(APPLY), {"store_name": "Anon"}, format="json").status_code
        == 401
    )


@pytest.mark.django_db
def test_seller_cannot_manage_store_status(api, seller, other_seller):
    api.force_authenticate(seller)
    response = api.patch(
        reverse(MANAGE, args=[other_seller.seller_profile.slug]),
        {"status": SellerProfile.Status.SUSPENDED},
        format="json",
    )
    assert response.status_code == 403
