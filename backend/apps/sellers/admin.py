from django.contrib import admin

from . import services
from .models import SellerProfile


@admin.register(SellerProfile)
class SellerProfileAdmin(admin.ModelAdmin):
    list_display = (
        "store_name",
        "slug",
        "user",
        "status",
        "approved_at",
    )
    list_filter = ("status",)
    search_fields = ("store_name", "slug", "user__email")
    readonly_fields = ("created_at", "updated_at")
    actions = ("approve_sellers", "suspend_sellers")

    @admin.action(description="Approve selected sellers")
    def approve_sellers(self, request, queryset):
        for profile in queryset:
            services.set_status(profile, SellerProfile.Status.APPROVED)

    @admin.action(description="Suspend selected sellers")
    def suspend_sellers(self, request, queryset):
        for profile in queryset:
            services.set_status(profile, SellerProfile.Status.SUSPENDED)
