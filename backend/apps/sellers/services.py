"""Write logic for seller profiles and onboarding."""
from __future__ import annotations

from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.common.slugs import unique_slug

from .models import SellerProfile

STORE_FIELDS = (
    "store_name",
    "slug",
    "tagline",
    "description",
    "logo_url",
    "support_email",
    "phone",
)


def default_store_name(user) -> str:
    """A sensible store name for an auto-provisioned seller."""
    full_name = f"{user.first_name} {user.last_name}".strip()
    if full_name:
        return full_name[:150]
    local_part = (user.email or "shop").split("@")[0]
    return (local_part or "shop")[:150]


def _slug_max_length() -> int:
    return SellerProfile._meta.get_field("slug").max_length


def _ensure_slug_available(slug: str, *, exclude_pk: int | None = None) -> None:
    queryset = SellerProfile.objects.filter(slug=slug)
    if exclude_pk is not None:
        queryset = queryset.exclude(pk=exclude_pk)
    if queryset.exists():
        raise ValidationError({"slug": "This store slug is already in use."})


def ensure_profile(user, *, approved: bool = False) -> SellerProfile:
    """Return the user's store, creating one if it is missing."""
    profile = SellerProfile.objects.filter(user=user).first()
    if profile is not None:
        return profile

    store_name = default_store_name(user)
    status = (
        SellerProfile.Status.APPROVED
        if approved
        else SellerProfile.Status.PENDING
    )
    return SellerProfile.objects.create(
        user=user,
        store_name=store_name,
        slug=unique_slug(SellerProfile, store_name, max_length=_slug_max_length()),
        status=status,
        support_email=user.email,
        approved_at=timezone.now()
        if status == SellerProfile.Status.APPROVED
        else None,
    )


@transaction.atomic
def apply_as_seller(user, data: dict) -> SellerProfile:
    """Create or refresh a pending store application.

    The account keeps the ``customer`` role until an admin approves it.
    """
    if getattr(user, "role", None) == "seller":
        return ensure_profile(user, approved=True)

    data = dict(data)
    store_name = (data.get("store_name") or "").strip()
    if not store_name:
        raise ValidationError({"store_name": "Store name is required."})
    data["store_name"] = store_name

    profile = SellerProfile.objects.filter(user=user).first()
    if profile is not None and profile.status == SellerProfile.Status.PENDING:
        raise ValidationError(
            {"detail": "Your seller application is already pending review."}
        )
    if profile is not None and profile.status == SellerProfile.Status.APPROVED:
        raise ValidationError({"detail": "This account is already an approved seller."})
    if profile is not None and profile.status == SellerProfile.Status.SUSPENDED:
        raise ValidationError(
            {"detail": "This seller account is suspended. Contact support."}
        )

    slug = (data.get("slug") or "").strip()
    if slug:
        _ensure_slug_available(slug, exclude_pk=profile.pk if profile else None)
    elif profile is not None and profile.slug:
        slug = profile.slug
    else:
        slug = unique_slug(SellerProfile, store_name, max_length=_slug_max_length())
    data["slug"] = slug

    data.setdefault("support_email", user.email)
    data["status"] = SellerProfile.Status.PENDING
    data["approved_at"] = None

    if profile is None:
        profile = SellerProfile.objects.create(user=user, **data)
        return profile

    for field in STORE_FIELDS:
        if field in data:
            setattr(profile, field, data[field])
    profile.status = SellerProfile.Status.PENDING
    profile.approved_at = None
    profile.save()
    return profile


@transaction.atomic
def update_store(profile: SellerProfile, data: dict) -> SellerProfile:
    """Update the editable store fields. Status is handled separately."""
    data = {key: value for key, value in data.items() if key in STORE_FIELDS}

    slug = data.get("slug")
    if slug:
        _ensure_slug_available(slug, exclude_pk=profile.pk)
    elif "slug" in data:
        data.pop("slug")

    for field, value in data.items():
        setattr(profile, field, value)
    profile.save()
    return profile


@transaction.atomic
def set_status(profile: SellerProfile, status: str) -> SellerProfile:
    """Apply an onboarding decision and its side effects."""
    if status not in SellerProfile.Status.values:
        raise ValidationError({"status": "Unknown seller status."})

    was_seller = profile.user.role == "seller"
    profile.status = status

    if status == SellerProfile.Status.APPROVED:
        profile.approved_at = timezone.now()
        if not was_seller:
            profile.user.role = "seller"
            profile.user.is_email_verified = True
            profile.user.save(update_fields=["role", "is_email_verified"])
    else:
        if status == SellerProfile.Status.REJECTED and not was_seller:
            profile.user.role = "customer"
            profile.user.save(update_fields=["role"])
        if status in (
            SellerProfile.Status.SUSPENDED,
            SellerProfile.Status.REJECTED,
        ):
            from apps.catalog.models import Product

            profile.user.products.filter(status=Product.Status.ACTIVE).update(
                status=Product.Status.ARCHIVED
            )

    profile.save()
    return profile


@transaction.atomic
def admin_update(profile: SellerProfile, data: dict) -> SellerProfile:
    """Update store fields and optionally the approval status/commission."""
    data = dict(data)
    status = data.pop("status", None)
    commission_rate = data.pop("commission_rate", None)
    if data:
        update_store(profile, data)
    if commission_rate is not None:
        profile.commission_rate = commission_rate
        profile.save(update_fields=["commission_rate", "updated_at"])
    if status is not None:
        set_status(profile, status)
    return profile
