"""Review creation/update rules."""
from __future__ import annotations

from django.db import transaction
from django.db.models import Avg, Count, Q
from rest_framework.exceptions import PermissionDenied, ValidationError

from apps.catalog.models import Product
from apps.orders.models import Order

from .models import Review


def _is_verified_purchase(*, user, product: Product) -> bool:
    return Order.objects.filter(
        user=user,
        status=Order.Status.DELIVERED,
        items__product=product,
    ).exists()


def product_rating_summary(product_id: int) -> dict:
    data = Review.objects.filter(product_id=product_id, is_approved=True).aggregate(
        average=Avg("rating"),
        count=Count("id"),
    )
    avg = data["average"]
    return {
        "rating_average": round(float(avg), 2) if avg is not None else None,
        "rating_count": int(data["count"] or 0),
    }


@transaction.atomic
def create_review(*, product: Product, user, data: dict) -> Review:
    if not getattr(user, "is_authenticated", False):
        raise PermissionDenied("Authentication required.")
    if product.status != Product.Status.ACTIVE and product.seller_id != getattr(user, "id", None):
        raise ValidationError({"detail": "This product is not available."})
    if Review.objects.filter(product=product, user=user).exists():
        raise ValidationError({"detail": "You have already reviewed this product."})

    rating = int(data["rating"])
    if rating < 1 or rating > 5:
        raise ValidationError({"rating": "Rating must be between 1 and 5."})

    return Review.objects.create(
        product=product,
        user=user,
        rating=rating,
        title=(data.get("title") or "").strip()[:120],
        comment=(data.get("comment") or "").strip(),
        is_verified_purchase=_is_verified_purchase(user=user, product=product),
        is_approved=True,
    )


@transaction.atomic
def update_review(*, review: Review, user, data: dict) -> Review:
    if review.user_id != getattr(user, "id", None) and not getattr(user, "is_staff", False):
        raise PermissionDenied("You can only manage your own review.")
    if "rating" in data:
        rating = int(data["rating"])
        if rating < 1 or rating > 5:
            raise ValidationError({"rating": "Rating must be between 1 and 5."})
        review.rating = rating
    if "title" in data:
        review.title = (data.get("title") or "").strip()[:120]
    if "comment" in data:
        review.comment = (data.get("comment") or "").strip()
    if getattr(user, "is_staff", False) and "is_approved" in data:
        review.is_approved = bool(data["is_approved"])
    review.save()
    return review


@transaction.atomic
def delete_review(*, review: Review, user) -> None:
    if review.user_id != getattr(user, "id", None) and not getattr(user, "is_staff", False):
        raise PermissionDenied("You can only manage your own review.")
    review.delete()
