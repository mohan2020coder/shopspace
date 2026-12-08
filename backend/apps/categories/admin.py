from django.contrib import admin

from .models import Category


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ("name", "slug", "parent", "is_active", "ordering")
    list_filter = ("is_active",)
    search_fields = ("name", "slug")
    list_select_related = ("parent",)
    ordering = ("ordering", "name")
