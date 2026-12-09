"""A user's saved products."""
from django.conf import settings
from django.db import models


class WishlistItem(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="wishlist_items",
    )
    product = models.ForeignKey(
        "catalog.Product",
        on_delete=models.CASCADE,
        related_name="wishlist_items",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ("-created_at", "-id")
        constraints = [
            models.UniqueConstraint(
                fields=("user", "product"),
                name="uniq_wishlist_item_user_product",
            ),
        ]
        indexes = [
            models.Index(fields=("user", "-created_at")),
        ]

    def __str__(self) -> str:
        return f"WishlistItem<{self.user_id}:{self.product_id}>"
