from django.contrib import admin

from .models import Shipment, ShipmentEvent, ShippingMethod


@admin.register(ShippingMethod)
class ShippingMethodAdmin(admin.ModelAdmin):
    list_display = ("name", "code", "currency", "rate", "is_active", "ordering")
    list_filter = ("is_active", "currency")
    search_fields = ("name", "code")
    prepopulated_fields = {"code": ("name",)}


class ShipmentEventInline(admin.TabularInline):
    model = ShipmentEvent
    extra = 0
    readonly_fields = ("status", "description", "location", "occurred_at", "created_by", "created_at")
    can_delete = False


@admin.register(Shipment)
class ShipmentAdmin(admin.ModelAdmin):
    list_display = ("order", "status", "carrier", "tracking_number", "updated_at")
    list_filter = ("status", "carrier")
    search_fields = ("order__number", "tracking_number", "carrier")
    readonly_fields = ("created_at", "updated_at", "shipped_at", "delivered_at")
    inlines = [ShipmentEventInline]
