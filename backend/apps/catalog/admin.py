from django.contrib import admin

from .models import Product, ProductImage


class ProductImageInline(admin.TabularInline):
    model = ProductImage
    extra = 0
    fields = ("image_url", "alt_text", "is_primary", "ordering")


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = (
        "name",
        "seller",
        "category",
        "brand",
        "price",
        "status",
        "is_featured",
    )
    list_filter = ("status", "is_featured", "category", "brand")
    search_fields = ("name", "slug", "sku", "seller__email")
    list_select_related = ("seller", "category", "brand")
    inlines = [ProductImageInline]
    readonly_fields = ("created_at", "updated_at")
