"""Write logic for brands."""
from __future__ import annotations

from django.db import transaction
from rest_framework.exceptions import ValidationError

from apps.common.slugs import unique_slug

from .models import Brand


def _ensure_slug_available(slug: str, *, exclude_pk: int | None = None) -> None:
    queryset = Brand.objects.filter(slug=slug)
    if exclude_pk is not None:
        queryset = queryset.exclude(pk=exclude_pk)
    if queryset.exists():
        raise ValidationError({"slug": "A brand with this slug already exists."})


@transaction.atomic
def create_brand(*, name: str, slug: str = "", **fields) -> Brand:
    slug = (slug or "").strip()
    if slug:
        _ensure_slug_available(slug)
    else:
        slug = unique_slug(
            Brand, name, max_length=Brand._meta.get_field("slug").max_length
        )
    return Brand.objects.create(name=name, slug=slug, **fields)


@transaction.atomic
def update_brand(brand: Brand, data: dict) -> Brand:
    data = dict(data)
    slug = data.get("slug")
    if slug:
        _ensure_slug_available(slug, exclude_pk=brand.pk)
    elif "slug" in data:
        data.pop("slug")

    for field, value in data.items():
        setattr(brand, field, value)
    brand.save()
    return brand


@transaction.atomic
def delete_brand(brand: Brand) -> None:
    brand.delete()
