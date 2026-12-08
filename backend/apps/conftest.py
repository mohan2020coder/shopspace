"""Shared fixtures and factories for the app test-suite."""
from decimal import Decimal

import pytest
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient

User = get_user_model()


@pytest.fixture
def api() -> APIClient:
    return APIClient()


@pytest.fixture
def password() -> str:
    return "Str0ngPass!2026"


@pytest.fixture
def customer(db, password) -> User:
    return User.objects.create_user(
        email="customer.shop@example.com", password=password
    )


@pytest.fixture
def seller(db, password) -> User:
    return User.objects.create_user(
        email="seller.shop@example.com",
        password=password,
        role=User.Role.SELLER,
        is_email_verified=True,
    )


@pytest.fixture
def other_seller(db, password) -> User:
    return User.objects.create_user(
        email="seller.other@example.com",
        password=password,
        role=User.Role.SELLER,
        is_email_verified=True,
    )


@pytest.fixture
def admin(db, password) -> User:
    return User.objects.create_user(
        email="admin.shop@example.com",
        password=password,
        role=User.Role.ADMIN,
        is_email_verified=True,
        is_staff=True,
    )


@pytest.fixture
def make_category(db):
    from apps.categories.models import Category
    from apps.common.slugs import unique_slug

    counter = iter(range(1, 10000))

    def _make(**kwargs):
        n = next(counter)
        name = kwargs.pop("name", f"Category {n}")
        slug = kwargs.pop("slug", unique_slug(Category, name))
        return Category.objects.create(name=name, slug=slug, **kwargs)

    return _make


@pytest.fixture
def make_brand(db):
    from apps.brands.models import Brand
    from apps.common.slugs import unique_slug

    counter = iter(range(1, 10000))

    def _make(**kwargs):
        n = next(counter)
        name = kwargs.pop("name", f"Brand {n}")
        slug = kwargs.pop("slug", unique_slug(Brand, name))
        return Brand.objects.create(name=name, slug=slug, **kwargs)

    return _make


@pytest.fixture
def make_product(db):
    from apps.catalog.models import Product
    from apps.common.slugs import unique_slug

    counter = iter(range(1, 10000))

    def _make(seller, category, **kwargs):
        n = next(counter)
        name = kwargs.pop("name", f"Product {n}")
        slug = kwargs.pop("slug", unique_slug(Product, name))
        defaults = {
            "sku": f"SKU-{n:05d}",
            "price": Decimal("99.00"),
            "status": Product.Status.ACTIVE,
        }
        defaults.update(kwargs)
        return Product.objects.create(
            seller=seller, category=category, name=name, slug=slug, **defaults
        )

    return _make
