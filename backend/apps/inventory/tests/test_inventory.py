"""Inventory API and stock service tests."""
import pytest
from django.urls import reverse
from rest_framework.exceptions import ValidationError

from apps.inventory import services
from apps.inventory.models import Inventory, StockMovement
from apps.sellers.models import SellerProfile
from apps.sellers.services import set_status

LIST = "inventory:inventory-list"
DETAIL = "inventory:inventory-detail"
ADJUST = "inventory:inventory-adjust"


def set_stock(product, quantity, **fields):
    return services.update_inventory(
        product.inventory, {"quantity": quantity, **fields}
    )


@pytest.mark.django_db
def test_inventory_auto_created_for_product(seller, make_category, make_product):
    product = make_product(
        seller=seller, category=make_category(), name="Auto", slug="auto"
    )

    inventory = Inventory.objects.get(product=product)
    assert inventory.quantity == 0
    assert inventory.reserved_quantity == 0
    assert inventory.track_inventory is True
    assert inventory.stock_status == Inventory.StockStatus.OUT_OF_STOCK


@pytest.mark.django_db
def test_product_api_exposes_stock_status(
    api, seller, make_category, make_product
):
    product = make_product(
        seller=seller, category=make_category(), name="Scarce", slug="scarce"
    )
    set_stock(product, 3, low_stock_threshold=5)

    response = api.get(reverse("catalog:product-detail", args=["scarce"]))

    assert response.status_code == 200
    body = response.json()
    assert body["stock_status"] == "low_stock"
    assert body["available_quantity"] == 3


@pytest.mark.django_db
def test_admin_updates_stock_and_records_restock(
    api, admin, seller, make_category, make_product
):
    product = make_product(
        seller=seller, category=make_category(), name="Restock", slug="restock"
    )
    api.force_authenticate(admin)

    response = api.patch(
        reverse(DETAIL, args=["restock"]),
        {"quantity": 20, "low_stock_threshold": 5},
        format="json",
    )

    assert response.status_code == 200, response.json()
    body = response.json()
    assert body["quantity"] == 20
    assert body["available_quantity"] == 20
    assert body["stock_status"] == "in_stock"

    movement = StockMovement.objects.get(product=product)
    assert movement.movement_type == StockMovement.MovementType.RESTOCK
    assert movement.quantity_delta == 20
    assert movement.created_by == admin


@pytest.mark.django_db
def test_quantity_below_reserved_rejected(
    api, admin, seller, make_category, make_product
):
    product = make_product(
        seller=seller, category=make_category(), name="Held", slug="held"
    )
    set_stock(product, 10)
    services.reserve_stock(product.inventory, 4)

    api.force_authenticate(admin)
    response = api.patch(
        reverse(DETAIL, args=["held"]), {"quantity": 2}, format="json"
    )

    assert response.status_code == 400
    assert "quantity" in response.json()


@pytest.mark.django_db
def test_adjust_blocks_negative_and_records_movement(
    api, admin, seller, make_category, make_product
):
    product = make_product(
        seller=seller, category=make_category(), name="Adjust", slug="adjust"
    )
    set_stock(product, 5)
    api.force_authenticate(admin)

    ok = api.post(
        reverse(ADJUST, args=["adjust"]),
        {"quantity_delta": -3, "reason": "Damaged units"},
        format="json",
    )
    assert ok.status_code == 200, ok.json()
    assert ok.json()["quantity"] == 2

    too_many = api.post(
        reverse(ADJUST, args=["adjust"]),
        {"quantity_delta": -10},
        format="json",
    )
    assert too_many.status_code == 400
    assert "quantity_delta" in too_many.json()

    movement = StockMovement.objects.filter(
        product=product, movement_type=StockMovement.MovementType.ADJUSTMENT
    ).latest("id")
    assert movement.quantity_delta == -3
    assert movement.note == "Damaged units"


@pytest.mark.django_db
def test_reserve_release_and_over_reserve(
    seller, make_category, make_product
):
    product = make_product(
        seller=seller, category=make_category(), name="Reserve", slug="reserve"
    )
    set_stock(product, 10)

    inventory = services.reserve_stock(product.inventory, 4)
    assert inventory.reserved_quantity == 4
    assert inventory.available_quantity == 6

    with pytest.raises(ValidationError):
        services.reserve_stock(inventory, 7)

    inventory = services.release_stock(inventory, 4)
    assert inventory.reserved_quantity == 0

    with pytest.raises(ValidationError):
        services.release_stock(inventory, 1)

    types = set(
        StockMovement.objects.filter(product=product).values_list(
            "movement_type", flat=True
        )
    )
    assert {
        StockMovement.MovementType.RESERVATION,
        StockMovement.MovementType.RELEASE,
    }.issubset(types)


@pytest.mark.django_db
def test_seller_sees_and_updates_own_inventory(
    api, seller, other_seller, make_category, make_product
):
    mine = make_product(
        seller=seller, category=make_category(), name="Mine", slug="inv-mine"
    )
    make_product(
        seller=other_seller,
        category=make_category(),
        name="Theirs",
        slug="inv-theirs",
    )
    api.force_authenticate(seller)

    listing = api.get(reverse(LIST)).json()
    assert [row["product"]["slug"] for row in listing] == [mine.slug]

    updated = api.patch(
        reverse(DETAIL, args=["inv-mine"]), {"quantity": 7}, format="json"
    )
    assert updated.status_code == 200, updated.json()
    assert updated.json()["quantity"] == 7

    hidden = api.patch(
        reverse(DETAIL, args=["inv-theirs"]), {"quantity": 7}, format="json"
    )
    assert hidden.status_code == 404


@pytest.mark.django_db
def test_suspended_seller_can_view_but_not_update(
    api, seller, make_category, make_product
):
    make_product(
        seller=seller, category=make_category(), name="Suspend", slug="suspend-inv"
    )
    set_status(seller.seller_profile, SellerProfile.Status.SUSPENDED)
    api.force_authenticate(seller)

    assert api.get(reverse(LIST)).status_code == 200
    response = api.patch(
        reverse(DETAIL, args=["suspend-inv"]), {"quantity": 3}, format="json"
    )
    assert response.status_code == 403


@pytest.mark.django_db
def test_customer_cannot_access_inventory(api, customer):
    api.force_authenticate(customer)
    assert api.get(reverse(LIST)).status_code == 403


@pytest.mark.django_db
def test_admin_filters_low_and_out_of_stock(
    api, admin, seller, make_category, make_product
):
    category = make_category()
    low = make_product(
        seller=seller, category=category, name="Low", slug="low-stock"
    )
    plenty = make_product(
        seller=seller, category=category, name="Plenty", slug="plenty"
    )
    out = make_product(
        seller=seller, category=category, name="Out", slug="out-stock"
    )
    set_stock(low, 2, low_stock_threshold=5)
    set_stock(plenty, 20)
    set_stock(out, 0)

    api.force_authenticate(admin)

    low_rows = api.get(reverse(LIST), {"low_stock": "true"}).json()
    assert [row["product"]["slug"] for row in low_rows] == ["low-stock"]

    out_rows = api.get(reverse(LIST), {"out_of_stock": "true"}).json()
    assert [row["product"]["slug"] for row in out_rows] == ["out-stock"]


@pytest.mark.django_db
def test_untracked_inventory_reports_in_stock_and_skips_reservations(
    seller, make_category, make_product
):
    product = make_product(
        seller=seller,
        category=make_category(),
        name="Untracked",
        slug="untracked",
    )
    inventory = set_stock(product, 0, track_inventory=False)

    assert inventory.stock_status == Inventory.StockStatus.IN_STOCK

    reserved = services.reserve_stock(inventory, 5)
    assert reserved.reserved_quantity == 0


@pytest.mark.django_db
def test_backorder_allows_reserving_beyond_stock(
    seller, make_category, make_product
):
    product = make_product(
        seller=seller,
        category=make_category(),
        name="Backorder",
        slug="backorder",
    )
    inventory = set_stock(product, 0, allow_backorder=True)
    assert inventory.stock_status == Inventory.StockStatus.BACKORDER

    inventory = services.reserve_stock(inventory, 5)
    assert inventory.reserved_quantity == 5
    assert inventory.available_quantity == 0
