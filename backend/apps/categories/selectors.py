"""Read queries for categories."""
from __future__ import annotations

from django.db.models import Count, QuerySet

from .models import Category


def list_categories(
    *, active_only: bool = False, parent_slug: str | None = None
) -> QuerySet[Category]:
    queryset = Category.objects.select_related("parent").annotate(
        children_count=Count("children")
    )
    if active_only:
        queryset = queryset.filter(is_active=True)
    if parent_slug == "root":
        queryset = queryset.filter(parent__isnull=True)
    elif parent_slug:
        queryset = queryset.filter(parent__slug=parent_slug)
    return queryset


def get_category_by_slug(
    slug: str, *, active_only: bool = False
) -> Category | None:
    queryset = Category.objects.select_related("parent")
    if active_only:
        queryset = queryset.filter(is_active=True)
    return queryset.filter(slug=slug).first()


def category_tree(*, active_only: bool = False) -> list[dict]:
    """Return categories nested as plain dicts (roots first)."""
    queryset = Category.objects.all()
    if active_only:
        queryset = queryset.filter(is_active=True)

    categories = list(queryset)
    nodes = {
        category.pk: {
            "id": category.pk,
            "name": category.name,
            "slug": category.slug,
            "is_active": category.is_active,
            "children": [],
        }
        for category in categories
    }

    roots: list[dict] = []
    for category in categories:
        node = nodes[category.pk]
        parent = nodes.get(category.parent_id) if category.parent_id else None
        (parent["children"] if parent else roots).append(node)
    return roots
