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
def user(db, password) -> User:
    return User.objects.create_user(
        email="customer@example.com",
        password=password,
        first_name="Cara",
        last_name="Customer",
    )
