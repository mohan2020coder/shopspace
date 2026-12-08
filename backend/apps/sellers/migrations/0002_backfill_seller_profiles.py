"""Give existing seller accounts an approved store profile."""
from django.db import migrations
from django.utils import timezone
from django.utils.text import slugify


def backfill_profiles(apps, schema_editor):
    User = apps.get_model("accounts", "User")
    SellerProfile = apps.get_model("sellers", "SellerProfile")

    for user in User.objects.filter(role="seller"):
        if SellerProfile.objects.filter(user=user).exists():
            continue

        full_name = f"{user.first_name} {user.last_name}".strip()
        store_name = full_name or (user.email or "shop").split("@")[0] or "shop"
        store_name = store_name[:150]
        base = slugify(store_name)[:170] or f"seller-{user.pk}"

        slug = base
        suffix = 2
        while SellerProfile.objects.filter(slug=slug).exists():
            tail = f"-{suffix}"
            slug = f"{base[: 170 - len(tail)]}{tail}"
            suffix += 1

        SellerProfile.objects.create(
            user=user,
            store_name=store_name,
            slug=slug,
            status="approved",
            support_email=user.email,
            approved_at=timezone.now(),
        )


def remove_profiles(apps, schema_editor):
    SellerProfile = apps.get_model("sellers", "SellerProfile")
    SellerProfile.objects.all().delete()


class Migration(migrations.Migration):
    dependencies = [
        ("sellers", "0001_initial"),
        ("accounts", "0001_initial"),
    ]

    operations = [
        migrations.RunPython(backfill_profiles, remove_profiles),
    ]
