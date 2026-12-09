from django.contrib import admin

from .models import Cart, CartItem


class CartItemInline(admin.TabularInline):
    model = CartItem
    extra = 0
    fields = ("product", "quantity", "reserved_quantity")
    readonly_fields = ("reserved_quantity",)


@admin.register(Cart)
class CartAdmin(admin.ModelAdmin):
    list_display = ("id", "user", "created_at", "updated_at")
    search_fields = ("user__email",)
    list_select_related = ("user",)
    readonly_fields = ("created_at", "updated_at")
    inlines = [CartItemInline]


@admin.register(CartItem)
class CartItemAdmin(admin.ModelAdmin):
    list_display = ("cart", "product", "quantity", "reserved_quantity")
    search_fields = ("cart__user__email", "product__name", "product__sku")
    list_select_related = ("cart", "product")
    readonly_fields = ("reserved_quantity", "created_at", "updated_at")
