from django.db.models import QuerySet

from .models import Review


def product_reviews(*, product_id: int, include_unapproved: bool = False) -> QuerySet[Review]:
    qs = Review.objects.select_related("user", "product").filter(product_id=product_id)
    if not include_unapproved:
        qs = qs.filter(is_approved=True)
    return qs.order_by("-created_at", "-id")


def user_reviews(*, user_id: int) -> QuerySet[Review]:
    return Review.objects.select_related("user", "product").filter(user_id=user_id).order_by("-created_at", "-id")
