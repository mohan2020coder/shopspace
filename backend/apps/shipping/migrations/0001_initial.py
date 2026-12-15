# Generated manually for Phase 10 shipping.
import django.db.models.deletion
import django.db.models.expressions
import django.utils.timezone
from decimal import Decimal
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):

    initial = True

    dependencies = [
        ("orders", "0003_order_shipping_fields"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name="ShippingMethod",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("name", models.CharField(max_length=100)),
                ("code", models.SlugField(max_length=50, unique=True)),
                ("description", models.TextField(blank=True)),
                ("rate", models.DecimalField(decimal_places=2, default=Decimal("0.00"), max_digits=12)),
                ("currency", models.CharField(default="INR", max_length=3)),
                ("free_shipping_threshold", models.DecimalField(blank=True, decimal_places=2, max_digits=12, null=True)),
                ("estimated_days_min", models.PositiveSmallIntegerField(default=2)),
                ("estimated_days_max", models.PositiveSmallIntegerField(default=5)),
                ("is_active", models.BooleanField(db_index=True, default=True)),
                ("ordering", models.PositiveSmallIntegerField(default=0)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
            ],
            options={
                "ordering": ("ordering", "rate", "id"),
            },
        ),
        migrations.CreateModel(
            name="Shipment",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("carrier", models.CharField(blank=True, max_length=100)),
                ("tracking_number", models.CharField(blank=True, max_length=100)),
                ("tracking_url", models.URLField(blank=True)),
                ("status", models.CharField(choices=[("pending", "Pending"), ("label_created", "Label created"), ("in_transit", "In transit"), ("out_for_delivery", "Out for delivery"), ("delivered", "Delivered"), ("failed", "Failed")], db_index=True, default="pending", max_length=30)),
                ("estimated_delivery_date", models.DateField(blank=True, null=True)),
                ("shipped_at", models.DateTimeField(blank=True, null=True)),
                ("delivered_at", models.DateTimeField(blank=True, null=True)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("order", models.OneToOneField(on_delete=django.db.models.deletion.CASCADE, related_name="shipment", to="orders.order")),
            ],
            options={
                "ordering": ("-created_at", "-id"),
            },
        ),
        migrations.CreateModel(
            name="ShipmentEvent",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("status", models.CharField(choices=[("pending", "Pending"), ("label_created", "Label created"), ("in_transit", "In transit"), ("out_for_delivery", "Out for delivery"), ("delivered", "Delivered"), ("failed", "Failed")], max_length=30)),
                ("description", models.CharField(blank=True, max_length=255)),
                ("location", models.CharField(blank=True, max_length=150)),
                ("occurred_at", models.DateTimeField(default=django.utils.timezone.now)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("created_by", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="shipment_events", to=settings.AUTH_USER_MODEL)),
                ("shipment", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="events", to="shipping.shipment")),
            ],
            options={
                "ordering": ("-occurred_at", "-id"),
            },
        ),
        migrations.AddConstraint(
            model_name="shippingmethod",
            constraint=models.CheckConstraint(condition=models.Q(("rate__gte", 0)), name="shipping_method_rate_gte_0"),
        ),
        migrations.AddConstraint(
            model_name="shippingmethod",
            constraint=models.CheckConstraint(condition=models.Q(("free_shipping_threshold__isnull", True), ("free_shipping_threshold__gte", 0), _connector="OR"), name="shipping_method_threshold_gte_0"),
        ),
        migrations.AddConstraint(
            model_name="shippingmethod",
            constraint=models.CheckConstraint(condition=models.Q(("estimated_days_max__gte", django.db.models.expressions.F("estimated_days_min"))), name="shipping_method_days_max_gte_min"),
        ),
        migrations.AddIndex(
            model_name="shipment",
            index=models.Index(fields=["status", "-updated_at"], name="shipping_sh_status_6e9d4b_idx"),
        ),
        migrations.AddIndex(
            model_name="shipment",
            index=models.Index(fields=["tracking_number"], name="shipping_sh_trackin_4a2e33_idx"),
        ),
        migrations.AddIndex(
            model_name="shipmentevent",
            index=models.Index(fields=["shipment", "-occurred_at"], name="shipping_sh_shipmen_7a6f2d_idx"),
        ),
    ]
