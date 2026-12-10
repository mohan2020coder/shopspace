"""Write operations for promotions and coupons."""
from __future__ import annotations

from django.db import transaction
from rest_framework.exceptions import ValidationError

from apps.common.slugs import unique_slug

from .models import Coupon, Promotion


def _promotion_slug(data: dict, *, instance: Promotion | None = None) -> str:
    slug = (data.pop("slug", "") or "").strip()
    if slug:
        clash = Promotion.objects.filter(slug=slug)
        if instance is not None:
            clash = clash.exclude(pk=instance.pk)
        if clash.exists():
            raise ValidationError(
                {"slug": "A promotion with this slug already exists."}
            )
        return slug
    if instance is not None:
        return instance.slug
    return unique_slug(
        Promotion,
        data.get("name", ""),
        max_length=Promotion._meta.get_field("slug").max_length,
    )


@transaction.atomic
def create_promotion(**data) -> Promotion:
    data = dict(data)
    data["slug"] = _promotion_slug(data)
    return Promotion.objects.create(**data)


@transaction.atomic
def update_promotion(instance: Promotion, data: dict) -> Promotion:
    data = dict(data)
    if "slug" in data:
        data["slug"] = _promotion_slug(data, instance=instance)
    for field, value in data.items():
        setattr(instance, field, value)
    instance.save()
    return instance


def _normalized_code(code: str) -> str:
    normalized = (code or "").strip().upper()
    if not normalized:
        raise ValidationError({"code": "Enter a coupon code."})
    return normalized


def _ensure_code_unique(code: str, *, exclude_pk: int | None = None) -> None:
    queryset = Coupon.objects.filter(code__iexact=code)
    if exclude_pk is not None:
        queryset = queryset.exclude(pk=exclude_pk)
    if queryset.exists():
        raise ValidationError({"code": "This coupon code already exists."})


@transaction.atomic
def create_coupon(**data) -> Coupon:
    data = dict(data)
    data["code"] = _normalized_code(data.get("code", ""))
    _ensure_code_unique(data["code"])
    return Coupon.objects.create(**data)


@transaction.atomic
def update_coupon(instance: Coupon, data: dict) -> Coupon:
    data = dict(data)
    if "code" in data:
        data["code"] = _normalized_code(data["code"])
        _ensure_code_unique(data["code"], exclude_pk=instance.pk)
    elif instance.code != instance.code.upper():
        data["code"] = instance.code.upper()
    for field, value in data.items():
        setattr(instance, field, value)
    instance.save()
    return instance
