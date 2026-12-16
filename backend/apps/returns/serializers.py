from rest_framework import serializers

from apps.orders.models import Order
from .models import ReturnRequest


class ReturnRequestSerializer(serializers.ModelSerializer):
    order_number = serializers.CharField(source="order.number", read_only=True)
    customer_email = serializers.EmailField(source="user.email", read_only=True)
    customer_name = serializers.SerializerMethodField()

    class Meta:
        model = ReturnRequest
        fields = (
            "id",
            "order_number",
            "status",
            "reason",
            "details",
            "admin_note",
            "refund_amount",
            "currency",
            "requested_at",
            "resolved_at",
            "refunded_at",
            "customer_email",
            "customer_name",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("id", "order_number", "status", "admin_note", "refund_amount", "currency", "requested_at", "resolved_at", "refunded_at", "customer_email", "customer_name", "created_at", "updated_at")

    def get_customer_name(self, obj):
        name = obj.user.full_name
        return name or obj.user.email


class CreateReturnRequestSerializer(serializers.Serializer):
    reason = serializers.CharField(max_length=255)
    details = serializers.CharField(required=False, allow_blank=True, default="")


class ReturnStatusSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=ReturnRequest.Status.choices)
    admin_note = serializers.CharField(max_length=255, required=False, allow_blank=True)
