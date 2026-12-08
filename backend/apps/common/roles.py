"""Role helpers usable from views and selectors."""
from __future__ import annotations


def user_is_admin(user) -> bool:
    """True for authenticated admins and superusers."""
    return bool(
        user
        and getattr(user, "is_authenticated", False)
        and (
            getattr(user, "is_superuser", False)
            or getattr(user, "role", None) == "admin"
        )
    )
