"""Read queries and filtering for products."""
from __future__ import annotations

from decimal import Decimal, InvalidOperation

from django.db.models import Avg, Case, Count, IntegerField, Q, QuerySet, Value, When
from django.db.models.functions import Coalesce

from apps.categories.models import Category

from .models import Product

ORDERING_CHOICES = {
    "price",
    "-price",
    "name",
    "-name",
    "created_at",
    "-created_at",
    "updated_at",
    "-updated_at",
}


def product_queryset(*, include_all: bool = False) -> QuerySet[Product]:
    queryset = (
        Product.objects.select_related(
            "seller", "seller__seller_profile", "category", "brand", "inventory"
        )
        .prefetch_related("images")
        .annotate(
            rating_count_annotated=Count("reviews", filter=Q(reviews__is_approved=True), distinct=True),
            rating_average_annotated=Avg("reviews__rating", filter=Q(reviews__is_approved=True)),
        )
    )
    if not include_all:
        queryset = queryset.filter(status=Product.Status.ACTIVE)
    return queryset


def descendant_category_ids(category: Category) -> set[int]:
    """All category ids in the subtree rooted at ``category`` (cycle-safe)."""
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


def _decimal(value: str | None) -> Decimal | None:
    if value in (None, ""):
        return None
    try:
        return Decimal(value)
    except (InvalidOperation, TypeError, ValueError):
        return None


def filter_products(
    queryset: QuerySet[Product],
    params,
    *,
    allow_status: bool = False,
) -> QuerySet[Product]:
    category_slug = params.get("category")
    if category_slug:
        category = Category.objects.filter(slug=category_slug).first()
        if category is None:
            return queryset.none()
        queryset = queryset.filter(
            category_id__in=descendant_category_ids(category)
        )

    brand_slug = params.get("brand")
    if brand_slug:
        queryset = queryset.filter(brand__slug=brand_slug)

    search = (params.get("q") or "").strip()
    if search:
        queryset = queryset.filter(
            Q(name__icontains=search)
            | Q(short_description__icontains=search)
            | Q(description__icontains=search)
            | Q(sku__icontains=search)
            | Q(brand__name__icontains=search)
            | Q(category__name__icontains=search)
        ).annotate(
            search_rank=Case(
                When(name__iexact=search, then=Value(0)),
                When(sku__iexact=search, then=Value(0)),
                When(name__istartswith=search, then=Value(1)),
                When(name__icontains=search, then=Value(2)),
                When(brand__name__icontains=search, then=Value(3)),
                When(category__name__icontains=search, then=Value(4)),
                default=Value(5),
                output_field=IntegerField(),
            )
        )

    min_price = _decimal(params.get("min_price"))
    if min_price is not None:
        queryset = queryset.filter(price__gte=min_price)
    max_price = _decimal(params.get("max_price"))
    if max_price is not None:
        queryset = queryset.filter(price__lte=max_price)

    featured = (params.get("featured") or "").lower()
    if featured in ("1", "true", "yes"):
        queryset = queryset.filter(is_featured=True)
    elif featured in ("0", "false", "no"):
        queryset = queryset.filter(is_featured=False)

    seller = params.get("seller")
    if seller and str(seller).isdigit():
        queryset = queryset.filter(seller_id=int(seller))

    if allow_status:
        status_value = params.get("status")
        if status_value:
            queryset = queryset.filter(status=status_value)

    ordering = params.get("ordering") or "-created_at"
    # relevance is default when searching and user did not explicitly pick an ordering
    if search and not params.get("ordering"):
        return queryset.order_by("search_rank", "-is_featured", "-created_at", "-id")
    if ordering == "relevance" and search:
        return queryset.order_by("search_rank", "-is_featured", "-created_at", "-id")
    if ordering not in ORDERING_CHOICES:
        ordering = "-created_at"
    return queryset.order_by(ordering, "-id")


def get_product_by_slug(
    slug: str, *, include_all: bool = False
) -> Product | None:
    return product_queryset(include_all=include_all).filter(slug=slug).first()
