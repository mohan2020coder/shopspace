"""Custom user model.

We introduce this in Phase 0, before the first migration, because changing
AUTH_USER_MODEL after tables exist is painful. The full auth flow
(registration, JWT, email verification, etc.) is implemented in Phase 1.
"""
from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    """Application user with a role used for authorization decisions."""

    class Role(models.TextChoices):
        CUSTOMER = "customer", "Customer"
        SELLER = "seller", "Seller"
        ADMIN = "admin", "Admin"

    email = models.EmailField("email address", unique=True)
    role = models.CharField(
        max_length=20,
        choices=Role.choices,
        default=Role.CUSTOMER,
        help_text="Determines which portal and permissions this user has.",
    )

    def __str__(self) -> str:
        return self.email or self.username
