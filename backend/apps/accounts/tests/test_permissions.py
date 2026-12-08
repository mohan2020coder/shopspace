"""Unit tests for role-based permission classes (no database needed)."""
from types import SimpleNamespace

from apps.accounts.permissions import (
    IsAdminRole,
    IsCustomer,
    IsEmailVerified,
    IsSeller,
)


def make_request(*, authenticated=True, role="customer", verified=False, superuser=False):
    user = SimpleNamespace(
        is_authenticated=authenticated,
        role=role,
        is_email_verified=verified,
        is_superuser=superuser,
    )
    return SimpleNamespace(user=user)


def test_is_customer_allows_customer_only():
    assert IsCustomer().has_permission(make_request(role="customer"), None) is True
    assert IsCustomer().has_permission(make_request(role="seller"), None) is False


def test_is_seller_allows_seller_only():
    assert IsSeller().has_permission(make_request(role="seller"), None) is True
    assert IsSeller().has_permission(make_request(role="customer"), None) is False


def test_is_admin_role_allows_admin_only():
    assert IsAdminRole().has_permission(make_request(role="admin"), None) is True
    assert IsAdminRole().has_permission(make_request(role="seller"), None) is False


def test_superuser_bypasses_role_checks():
    request = make_request(role="customer", superuser=True)
    assert IsSeller().has_permission(request, None) is True
    assert IsAdminRole().has_permission(request, None) is True


def test_unauthenticated_is_rejected():
    request = make_request(authenticated=False, role="admin")
    assert IsAdminRole().has_permission(request, None) is False


def test_is_email_verified_requires_verified_user():
    assert IsEmailVerified().has_permission(make_request(verified=True), None) is True
    assert IsEmailVerified().has_permission(make_request(verified=False), None) is False
    assert (
        IsEmailVerified().has_permission(
            make_request(authenticated=False, verified=True), None
        )
        is False
    )
