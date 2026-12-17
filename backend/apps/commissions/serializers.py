from rest_framework import serializers

from .models import CommissionRecord, Settlement


class CommissionRecordSerializer(serializers.ModelSerializer):
    order_number = serializers.CharField(source='order.number', read_only=True)
    product_name = serializers.CharField(source='order_item.product_name', read_only=True)
    seller_name = serializers.CharField(source='seller.email', read_only=True)
    settlement_reference = serializers.CharField(source='settlement.reference', read_only=True, default='')

    class Meta:
        model = CommissionRecord
        fields = (
            'id','order','order_number','order_item','product_name','seller','seller_name',
            'settlement','settlement_reference','currency','gross_amount','commission_rate',
            'commission_amount','seller_earning','status','created_at','updated_at'
        )
        read_only_fields = fields


class SettlementSerializer(serializers.ModelSerializer):
    seller_name = serializers.CharField(source='seller.email', read_only=True)

    class Meta:
        model = Settlement
        fields = (
            'id','reference','seller','seller_name','status','currency','gross_amount',
            'commission_amount','seller_earning','note','created_at','updated_at','paid_at'
        )
        read_only_fields = fields


class SettlementCreateSerializer(serializers.Serializer):
    seller_id = serializers.IntegerField(required=False)


class SettlementPaySerializer(serializers.Serializer):
    note = serializers.CharField(required=False, allow_blank=True, max_length=255)
