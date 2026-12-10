from django.contrib import admin

from .models import Coupon, Promotion


@admin.register(Promotion)
class PromotionAdmin(admin.ModelAdmin):
    list_display = (
        "name",
        "scope",
        "target",
        "discount_type",
        "value",
        "is_active",
        "priority",
        "starts_at",
        "ends_at",
    )
    list_filter = ("scope", "discount_type", "is_active")
    search_fields = ("name", "description")
    list_select_related = ("product", "category", "brand", "seller")
    readonly_fields = ("created_at", "updated_at")

    @admin.display(description="Target")
    def target(self, obj: Promotion) -> str:
        if obj.scope == Promotion.Scope.ALL:
            return "Entire store"
        return (
            getattr(obj.product, "name", None)
            or getattr(obj.category, "name", None)
            or getattr(obj.brand, "name", None)
            or getattr(obj.seller, "email", None)
            or "-"
        )


@admin.register(Coupon)
class CouponAdmin(admin.ModelAdmin):
    list_display = (
        "code",
        "discount_type",
        "value",
        "currency",
        "min_order_amount",
        "is_active",
        "starts_at",
        "ends_at",
    )
    list_filter = ("discount_type", "is_active", "currency")
    search_fields = ("code", "description")
    readonly_fields = ("created_at", "updated_at")
