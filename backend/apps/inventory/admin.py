from django.contrib import admin

from .models import Inventory, StockMovement


@admin.register(Inventory)
class InventoryAdmin(admin.ModelAdmin):
    list_display = (
        "product",
        "quantity",
        "reserved_quantity",
        "low_stock_threshold",
        "track_inventory",
        "allow_backorder",
    )
    list_filter = ("track_inventory", "allow_backorder")
    search_fields = ("product__name", "product__sku", "product__seller__email")
    list_select_related = ("product",)
    readonly_fields = ("created_at", "updated_at")


@admin.register(StockMovement)
class StockMovementAdmin(admin.ModelAdmin):
    list_display = (
        "product",
        "movement_type",
        "quantity_delta",
        "reserved_delta",
        "quantity_after",
        "reserved_after",
        "created_by",
        "created_at",
    )
    list_filter = ("movement_type",)
    search_fields = ("product__name", "product__sku", "note")
    list_select_related = ("product", "created_by")
    readonly_fields = (
        "product",
        "movement_type",
        "quantity_delta",
        "reserved_delta",
        "quantity_after",
        "reserved_after",
        "note",
        "created_by",
        "created_at",
    )
