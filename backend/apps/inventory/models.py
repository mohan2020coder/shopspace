"""Per-product stock levels and an append-only movement ledger.

One ``Inventory`` row exists per product. ``quantity`` is on-hand stock,
``reserved_quantity`` is held for carts/orders (Phase 6/8). Available stock is
``quantity - reserved_quantity`` and may go negative only when backorders are
allowed.
"""
from django.conf import settings
from django.db import models
from django.db.models import F, Q


class Inventory(models.Model):
    class StockStatus(models.TextChoices):
        IN_STOCK = "in_stock", "In stock"
        LOW_STOCK = "low_stock", "Low stock"
        OUT_OF_STOCK = "out_of_stock", "Out of stock"
        BACKORDER = "backorder", "Backorder"

    product = models.OneToOneField(
        "catalog.Product",
        on_delete=models.CASCADE,
        related_name="inventory",
    )
    quantity = models.PositiveIntegerField(default=0)
    reserved_quantity = models.PositiveIntegerField(default=0)
    low_stock_threshold = models.PositiveIntegerField(default=5)
    track_inventory = models.BooleanField(default=True)
    allow_backorder = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ("-updated_at", "-id")
        constraints = [
            models.CheckConstraint(
                condition=Q(allow_backorder=True)
                | Q(reserved_quantity__lte=F("quantity")),
                name="inventory_reserved_lte_quantity_unless_backorder",
            ),
        ]

    def __str__(self) -> str:
        return f"Inventory<{self.product_id}>"

    @property
    def available_quantity(self) -> int:
        return max(self.quantity - self.reserved_quantity, 0)

    @property
    def stock_status(self) -> str:
        if not self.track_inventory:
            return self.StockStatus.IN_STOCK
        available = self.quantity - self.reserved_quantity
        if available <= 0:
            if self.allow_backorder:
                return self.StockStatus.BACKORDER
            return self.StockStatus.OUT_OF_STOCK
        if available <= self.low_stock_threshold:
            return self.StockStatus.LOW_STOCK
        return self.StockStatus.IN_STOCK

    def can_fulfill(self, quantity: int = 1) -> bool:
        if not self.track_inventory or self.allow_backorder:
            return True
        return self.available_quantity >= quantity


class StockMovement(models.Model):
    class MovementType(models.TextChoices):
        RESTOCK = "restock", "Restock"
        ADJUSTMENT = "adjustment", "Adjustment"
        RESERVATION = "reservation", "Reservation"
        RELEASE = "release", "Release"
        SALE = "sale", "Sale"
        RETURN = "return", "Return"

    product = models.ForeignKey(
        "catalog.Product",
        on_delete=models.CASCADE,
        related_name="stock_movements",
    )
    movement_type = models.CharField(
        max_length=20, choices=MovementType.choices
    )
    quantity_delta = models.IntegerField(default=0)
    reserved_delta = models.IntegerField(default=0)
    quantity_after = models.PositiveIntegerField()
    reserved_after = models.PositiveIntegerField()
    note = models.CharField(max_length=255, blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="stock_movements",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ("-created_at", "-id")
        indexes = [
            models.Index(fields=("product", "-created_at")),
        ]

    def __str__(self) -> str:
        return f"{self.movement_type} {self.quantity_delta:+d} <{self.product_id}>"
