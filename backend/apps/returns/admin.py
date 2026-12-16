from django.contrib import admin

from .models import ReturnRequest


@admin.register(ReturnRequest)
class ReturnRequestAdmin(admin.ModelAdmin):
    list_display = ("order", "user", "status", "refund_amount", "currency", "requested_at", "refunded_at")
    list_filter = ("status", "currency")
    search_fields = ("order__number", "user__email", "reason")
