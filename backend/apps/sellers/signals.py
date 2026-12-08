"""Ensure every seller account has an approved store profile."""
from django.db.models.signals import post_save
from django.dispatch import receiver

from apps.accounts.models import User
from apps.common.slugs import unique_slug

from .models import SellerProfile
from .services import default_store_name


@receiver(post_save, sender=User)
def create_seller_profile(sender, instance: User, **kwargs) -> None:
    if getattr(instance, "role", None) != User.Role.SELLER:
        return
    if SellerProfile.objects.filter(user=instance).exists():
        return

    store_name = default_store_name(instance)
    SellerProfile.objects.create(
        user=instance,
        store_name=store_name,
        slug=unique_slug(
            SellerProfile,
            store_name,
            max_length=SellerProfile._meta.get_field("slug").max_length,
        ),
        status=SellerProfile.Status.APPROVED,
        support_email=instance.email,
        approved_at=instance.date_joined,
    )
