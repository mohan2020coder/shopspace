"""Category API tests (public reads, admin writes, tree safety)."""
import pytest
from django.urls import reverse

LIST = "categories:category-list"
DETAIL = "categories:category-detail"
TREE = "categories:category-tree"


@pytest.mark.django_db
def test_public_list_hides_inactive(api, make_category):
    make_category(name="Active Category", slug="active-category")
    make_category(name="Hidden Category", slug="hidden-category", is_active=False)

    response = api.get(reverse(LIST))

    assert response.status_code == 200
    slugs = {category["slug"] for category in response.json()}
    assert "active-category" in slugs
    assert "hidden-category" not in slugs


@pytest.mark.django_db
def test_admin_list_includes_inactive(api, admin, make_category):
    make_category(name="Hidden Category", slug="hidden-category", is_active=False)
    api.force_authenticate(admin)

    response = api.get(reverse(LIST))

    assert response.status_code == 200
    assert "hidden-category" in {c["slug"] for c in response.json()}


@pytest.mark.django_db
def test_anonymous_cannot_create(api):
    response = api.post(reverse(LIST), {"name": "Electronics"}, format="json")
    assert response.status_code == 401


@pytest.mark.django_db
def test_customer_cannot_create(api, customer):
    api.force_authenticate(customer)
    response = api.post(reverse(LIST), {"name": "Electronics"}, format="json")
    assert response.status_code == 403


@pytest.mark.django_db
def test_admin_creates_category_with_slug(api, admin):
    api.force_authenticate(admin)
    response = api.post(
        reverse(LIST), {"name": "Consumer Electronics"}, format="json"
    )

    assert response.status_code == 201
    body = response.json()
    assert body["slug"] == "consumer-electronics"
    assert body["parent"] is None
    assert body["children_count"] == 0


@pytest.mark.django_db
def test_duplicate_name_gets_unique_slug(api, admin):
    api.force_authenticate(admin)
    api.post(reverse(LIST), {"name": "Books"}, format="json")
    response = api.post(reverse(LIST), {"name": "Books"}, format="json")

    assert response.status_code == 201
    assert response.json()["slug"] == "books-2"


@pytest.mark.django_db
def test_tree_nests_children(api, admin, make_category):
    root = make_category(name="Electronics", slug="electronics")
    make_category(name="Phones", slug="phones", parent=root)
    api.force_authenticate(admin)

    response = api.get(reverse(TREE))

    assert response.status_code == 200
    tree = response.json()
    assert len(tree) == 1
    assert tree[0]["slug"] == "electronics"
    assert tree[0]["children"][0]["slug"] == "phones"


@pytest.mark.django_db
def test_cannot_set_parent_to_descendant(api, admin, make_category):
    root = make_category(name="Root", slug="root")
    child = make_category(name="Child", slug="child", parent=root)
    api.force_authenticate(admin)

    response = api.patch(
        reverse(DETAIL, args=[root.slug]),
        {"parent": child.slug},
        format="json",
    )

    assert response.status_code == 400
    assert "parent" in response.json()


@pytest.mark.django_db
def test_cannot_set_self_as_parent(api, admin, make_category):
    node = make_category(name="Node", slug="node")
    api.force_authenticate(admin)

    response = api.patch(
        reverse(DETAIL, args=["node"]), {"parent": "node"}, format="json"
    )

    assert response.status_code == 400


@pytest.mark.django_db
def test_delete_blocked_when_children(api, admin, make_category):
    root = make_category(name="Root", slug="root")
    make_category(name="Child", slug="child", parent=root)
    api.force_authenticate(admin)

    response = api.delete(reverse(DETAIL, args=["root"]))

    assert response.status_code == 400


@pytest.mark.django_db
def test_delete_blocked_when_products(
    api, admin, seller, make_category, make_product
):
    category = make_category(name="Gadgets", slug="gadgets")
    make_product(seller=seller, category=category)
    api.force_authenticate(admin)

    response = api.delete(reverse(DETAIL, args=["gadgets"]))

    assert response.status_code == 400


@pytest.mark.django_db
def test_update_category_keeps_slug(api, admin, make_category):
    make_category(name="Old Name", slug="stable-slug")
    api.force_authenticate(admin)

    response = api.patch(
        reverse(DETAIL, args=["stable-slug"]),
        {"name": "New Name", "ordering": 5},
        format="json",
    )

    assert response.status_code == 200
    body = response.json()
    assert body["name"] == "New Name"
    assert body["slug"] == "stable-slug"
    assert body["ordering"] == 5


@pytest.mark.django_db
def test_inactive_detail_hidden_from_public(api, admin, make_category):
    make_category(name="Hidden", slug="hidden", is_active=False)

    assert api.get(reverse(DETAIL, args=["hidden"])).status_code == 404

    api.force_authenticate(admin)
    assert api.get(reverse(DETAIL, args=["hidden"])).status_code == 200
