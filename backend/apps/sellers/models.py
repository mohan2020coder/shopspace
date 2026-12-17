"""Seller storefront profiles.

Every ``seller`` user owns one ``SellerProfile``. A customer can apply to
become a seller; an admin approves the application, which promotes the account
to the ``seller`` role. Products always point at the user, never the profile.
"""
from django.conf import settings
from django.db import models


class SellerProfile(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        APPROVED = "approved", "Approved"
        SUSPENDED = "suspended", "Suspended"
        REJECTED = "rejected", "Rejected"

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="seller_profile",
    )
    store_name = models.CharField(max_length=150)
    slug = models.SlugField(max_length=170, unique=True, blank=True)
    tagline = models.CharField(max_length=200, blank=True)
    description = models.TextField(blank=True)
    logo_url = models.URLField(blank=True)
    support_email = models.EmailField(blank=True)
    phone = models.CharField(max_length=32, blank=True)
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING,
        db_index=True,
    )
    commission_rate = models.DecimalField(max_digits=5, decimal_places=2, default=10.00)

    approved_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ("store_name", "id")

    def __str__(self) -> str:
        return self.store_name
