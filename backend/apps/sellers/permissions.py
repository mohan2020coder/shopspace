"""Permissions related to seller onboarding."""
from rest_framework.permissions import BasePermission

from apps.accounts.permissions import IsAdminRole, IsSeller


class IsApprovedSeller(BasePermission):
    """Allow only sellers whose store has been approved by an admin."""

    message = "Only approved sellers can perform this action."

    def has_permission(self, request, view) -> bool:
        user = request.user
        if not (
            user
            and getattr(user, "is_authenticated", False)
            and getattr(user, "role", None) == "seller"
        ):
            return False
        profile = getattr(user, "seller_profile", None)
        return bool(profile and profile.status == "approved")


class IsAdminOrApprovedSeller(BasePermission):
    """Admins manage every product; approved sellers manage their own."""

    def has_permission(self, request, view) -> bool:
        return IsAdminRole().has_permission(
            request, view
        ) or IsApprovedSeller().has_permission(request, view)


class IsAdminOrSeller(BasePermission):
    """Admins or any seller account (including suspended ones) may read."""

    def has_permission(self, request, view) -> bool:
        return IsAdminRole().has_permission(
            request, view
        ) or IsSeller().has_permission(request, view)
