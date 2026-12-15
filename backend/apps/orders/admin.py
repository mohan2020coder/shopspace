from django.contrib import admin

from .models import Order, OrderItem


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    fields = (
        "product_name",
        "sku",
        "seller_name",
        "quantity",
        "unit_price",
        "line_total",
        "stock_quantity",
    )
    readonly_fields = fields
    can_delete = False


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = (
        "number",
        "user",
        "status",
        "currency",
        "shipping_total",
        "shipping_method_code",
        "shipping_method_name",
        "shipping_rate",
        "total",
        "placed_at",
    )
    list_filter = ("status", "currency", "placed_at")
    search_fields = (
        "number",
        "user__email",
        "shipping_name",
        "shipping_phone",
    )
    list_select_related = ("user",)
    readonly_fields = (
        "number",
        "user",
        "currency",
        "subtotal",
        "discount_total",
        "coupon_code",
        "coupon_discount",
        "shipping_total",
        "total",
        "placed_at",
        "updated_at",
        "cancelled_at",
        "cancelled_by",
    )
    inlines = [OrderItemInline]


@admin.register(OrderItem)
class OrderItemAdmin(admin.ModelAdmin):
    list_display = (
        "order",
        "product_name",
        "seller_name",
        "quantity",
        "line_total",
        "stock_quantity",
    )
    list_select_related = ("order", "product", "seller")
    search_fields = ("order__number", "product_name", "sku", "seller_name")
    readonly_fields = (
        "order",
        "product",
        "seller",
        "product_name",
        "product_slug",
        "sku",
        "seller_name",
        "image_url",
        "currency",
        "base_unit_price",
        "unit_price",
        "quantity",
        "line_subtotal",
        "discount_amount",
        "line_total",
        "promotion_name",
        "stock_quantity",
        "created_at",
    )
