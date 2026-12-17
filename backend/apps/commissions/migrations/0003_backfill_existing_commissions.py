from decimal import Decimal, ROUND_HALF_UP

from django.db import migrations

MONEY = Decimal("0.01")
DEFAULT_RATE = Decimal("10.00")


def money(value) -> Decimal:
    return Decimal(value).quantize(MONEY, rounding=ROUND_HALF_UP)


def backfill(apps, schema_editor):
    CommissionRecord = apps.get_model("commissions", "CommissionRecord")
    OrderItem = apps.get_model("orders", "OrderItem")
    SellerProfile = apps.get_model("sellers", "SellerProfile")

    items = OrderItem.objects.select_related("order", "seller").filter(
        order__payment_status__in=["paid", "refunded"],
        seller__isnull=False,
    )
    for item in items:
        if CommissionRecord.objects.filter(order_item_id=item.pk).exists():
            continue
        profile = SellerProfile.objects.filter(user_id=item.seller_id).first()
        rate = Decimal(getattr(profile, "commission_rate", None) or DEFAULT_RATE)
        gross = money(item.line_total)
        commission = money((gross * rate) / Decimal("100"))
        earning = money(gross - commission)
        CommissionRecord.objects.create(
            order_id=item.order_id,
            order_item_id=item.pk,
            seller_id=item.seller_id,
            currency=item.currency or item.order.currency,
            gross_amount=gross,
            commission_rate=rate,
            commission_amount=commission,
            seller_earning=earning,
            status="refunded" if item.order.payment_status == "refunded" else "pending",
        )


class Migration(migrations.Migration):

    dependencies = [
        ("commissions", "0002_rename_commissions_seller__7a1a2b_idx_commissions_seller__a4a82d_idx_and_more"),
        ("sellers", "0002_sellerprofile_commission_rate"),
    ]

    operations = [
        migrations.RunPython(backfill, migrations.RunPython.noop),
    ]
