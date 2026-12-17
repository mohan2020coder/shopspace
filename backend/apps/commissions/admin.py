from django.contrib import admin

from .models import CommissionRecord, Settlement


@admin.register(CommissionRecord)
class CommissionRecordAdmin(admin.ModelAdmin):
    list_display = ('id','order','order_item','seller','gross_amount','commission_rate','commission_amount','seller_earning','status','settlement','created_at')
    list_filter = ('status','currency')
    search_fields = ('order__number','seller__email')


@admin.register(Settlement)
class SettlementAdmin(admin.ModelAdmin):
    list_display = ('reference','seller','status','currency','gross_amount','commission_amount','seller_earning','created_at','paid_at')
    list_filter = ('status','currency')
    search_fields = ('reference','seller__email')
