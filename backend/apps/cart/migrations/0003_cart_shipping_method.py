# Generated manually for Phase 10 shipping.
import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("cart", "0002_cart_coupon_cart_coupon_applied_at"),
        ("shipping", "0001_initial"),
    ]

    operations = [
        migrations.AddField(
            model_name="cart",
            name="shipping_method",
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.SET_NULL,
                related_name="carts",
                to="shipping.shippingmethod",
            ),
        ),
    ]
