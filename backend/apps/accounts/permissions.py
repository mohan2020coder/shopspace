"""Role-based DRF permission classes.

Roles are kept as plain strings so this module can be imported without
loading the User model (avoids app-registry timing issues).
"""
from rest_framework.permissions import BasePermission


class HasRole(BasePermission):
    """Allow access only to authenticated users with an allowed role.

    Superusers always pass. Subclass and set :attr:`allowed_roles`.
    """

    allowed_roles: tuple[str, ...] = ()
    message = "You do not have permission to perform this action."

    def has_permission(self, request, view) -> bool:
        user = request.user
        if not (user and user.is_authenticated):
            return False
        if getattr(user, "is_superuser", False):
            return True
        return getattr(user, "role", None) in self.allowed_roles


class IsCustomer(HasRole):
    allowed_roles = ("customer",)


class IsSeller(HasRole):
    allowed_roles = ("seller",)


class IsAdminRole(HasRole):
    allowed_roles = ("admin",)


class IsEmailVerified(BasePermission):
    """Allow access only to authenticated users with a verified email."""

    message = "Your email address is not verified."

    def has_permission(self, request, view) -> bool:
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and getattr(user, "is_email_verified", False)
        )
