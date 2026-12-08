"""Slug helpers shared by catalog-style models."""
from __future__ import annotations

from django.db import models
from django.utils.text import slugify


def unique_slug(
    model: type[models.Model],
    value: str,
    *,
    slug_field: str = "slug",
    max_length: int = 255,
    exclude_pk: int | None = None,
) -> str:
    """Return a slug unique for ``model`` derived from ``value``.

    Appends ``-2``, ``-3``, ... on collision. Only the slug column is read, so
    the existence checks stay cheap on the unique index.
    """
    base = slugify(value or "")[:max_length].strip("-") or "item"
    queryset = model._default_manager.all()
    if exclude_pk is not None:
        queryset = queryset.exclude(pk=exclude_pk)

    candidate = base
    suffix = 2
    while queryset.filter(**{slug_field: candidate}).exists():
        tail = f"-{suffix}"
        candidate = f"{base[: max_length - len(tail)]}{tail}"
        suffix += 1
    return candidate
