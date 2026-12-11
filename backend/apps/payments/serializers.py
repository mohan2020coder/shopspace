"""Serializers for payment attempts and admin payment reporting."""
from __future__ import annotations

from rest_framework import serializers

from .models import Payment


class PaymentSerializer(serializers.ModelSerializer):
    order_number = serializers.CharField(source="order.number", read_only=True)
    checkout = serializers.JSONField(source="checkout_payload", read_only=True)

    class Meta:
        model = Payment
        fields = (
            "reference",
            "order_number",
            "provider",
            "provider_order_id",
            "provider_payment_id",
            "amount",
            "currency",
            "status",
            "method",
            "failure_code",
            "failure_message",
            "checkout",
            "created_at",
            "updated_at",
            "paid_at",
            "failed_at",
            "cancelled_at",
        )
        read_only_fields = fields


class AdminPaymentSerializer(PaymentSerializer):
    customer = serializers.SerializerMethodField()
    order_status = serializers.CharField(source="order.status", read_only=True)

    class Meta(PaymentSerializer.Meta):
        fields = PaymentSerializer.Meta.fields + (
            "customer",
            "order_status",
        )
        read_only_fields = fields

    def get_customer(self, obj: Payment) -> dict:
        user = obj.order.user
        return {
            "id": user.id,
            "email": user.email,
            "first_name": user.first_name,
            "last_name": user.last_name,
        }


class SandboxPaymentSerializer(serializers.Serializer):
    outcome = serializers.ChoiceField(choices=("success", "failure"))
