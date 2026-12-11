from django.contrib import admin

from .models import Payment, PaymentEvent


class PaymentEventInline(admin.TabularInline):
    model = PaymentEvent
    extra = 0
    fields = ("event_id", "event_type", "status", "created_at", "processed_at")
    readonly_fields = fields
    can_delete = False


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = (
        "reference",
        "order",
        "provider",
        "status",
        "amount",
        "currency",
        "method",
        "created_at",
    )
    list_filter = ("status", "provider", "currency", "created_at")
    search_fields = (
        "reference",
        "order__number",
        "order__user__email",
        "provider_order_id",
        "provider_payment_id",
    )
    list_select_related = ("order", "order__user")
    readonly_fields = (
        "reference",
        "order",
        "provider",
        "provider_order_id",
        "provider_payment_id",
        "amount",
        "currency",
        "status",
        "method",
        "failure_code",
        "failure_message",
        "checkout_payload",
        "created_at",
        "updated_at",
        "paid_at",
        "failed_at",
        "cancelled_at",
    )
    inlines = [PaymentEventInline]


@admin.register(PaymentEvent)
class PaymentEventAdmin(admin.ModelAdmin):
    list_display = (
        "event_id",
        "provider",
        "event_type",
        "status",
        "payment",
        "created_at",
    )
    list_filter = ("provider", "status", "event_type", "created_at")
    search_fields = ("event_id", "payment__reference", "payment__order__number")
    list_select_related = ("payment", "payment__order")
    readonly_fields = (
        "provider",
        "event_id",
        "event_type",
        "payment",
        "payload",
        "status",
        "created_at",
        "processed_at",
    )
