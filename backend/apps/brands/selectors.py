"""Read queries for brands."""
from __future__ import annotations

from django.db.models import QuerySet

from .models import Brand


def list_brands(*, active_only: bool = False) -> QuerySet[Brand]:
    queryset = Brand.objects.all()
    if active_only:
        queryset = queryset.filter(is_active=True)
    return queryset


def get_brand_by_slug(slug: str, *, active_only: bool = False) -> Brand | None:
    queryset = Brand.objects.all()
    if active_only:
        queryset = queryset.filter(is_active=True)
    return queryset.filter(slug=slug).first()
