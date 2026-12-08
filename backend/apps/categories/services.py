"""Write logic for categories (slug generation, tree safety, deletion rules)."""
from __future__ import annotations

from django.db import transaction
from rest_framework.exceptions import ValidationError

from apps.common.slugs import unique_slug

from .models import Category


def descendant_ids(category: Category) -> set[int]:
    """All ids in the subtree rooted at ``category`` (cycle-safe)."""
    visited: set[int] = set()
    frontier = {category.pk}
    while frontier:
        visited.update(frontier)
        frontier = set(
            Category.objects.filter(parent_id__in=frontier).values_list(
                "pk", flat=True
            )
        ) - visited
    return visited


def _validate_parent(category: Category | None, parent: Category | None) -> None:
    if parent is None:
        return
    if category is not None:
        if parent.pk == category.pk:
            raise ValidationError({"parent": "A category cannot be its own parent."})
        if parent.pk in descendant_ids(category):
            raise ValidationError(
                {"parent": "A category cannot be moved under its own descendant."}
            )


def _ensure_slug_available(slug: str, *, exclude_pk: int | None = None) -> None:
    queryset = Category.objects.filter(slug=slug)
    if exclude_pk is not None:
        queryset = queryset.exclude(pk=exclude_pk)
    if queryset.exists():
        raise ValidationError({"slug": "A category with this slug already exists."})


@transaction.atomic
def create_category(*, name: str, parent=None, slug: str = "", **fields) -> Category:
    _validate_parent(None, parent)
    slug = (slug or "").strip()
    if slug:
        _ensure_slug_available(slug)
    else:
        slug = unique_slug(
            Category,
            name,
            max_length=Category._meta.get_field("slug").max_length,
        )
    return Category.objects.create(name=name, slug=slug, parent=parent, **fields)


@transaction.atomic
def update_category(category: Category, data: dict) -> Category:
    data = dict(data)
    if "parent" in data:
        _validate_parent(category, data["parent"])

    slug = data.get("slug")
    if slug:
        _ensure_slug_available(slug, exclude_pk=category.pk)
    elif "slug" in data:
        data.pop("slug")

    for field, value in data.items():
        setattr(category, field, value)
    category.save()
    return category


@transaction.atomic
def delete_category(category: Category) -> None:
    if category.children.exists():
        raise ValidationError(
            {"detail": "Delete or move this category's subcategories first."}
        )
    if category.products.exists():
        raise ValidationError(
            {"detail": "This category still has products; reassign them first."}
        )
    category.delete()
