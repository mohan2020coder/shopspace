"""Create an inventory row for every product that predates the app."""
from django.db import migrations


def backfill_inventory(apps, schema_editor):
    Product = apps.get_model("catalog", "Product")
    Inventory = apps.get_model("inventory", "Inventory")

    for product_id in Product.objects.values_list("pk", flat=True):
        Inventory.objects.get_or_create(product_id=product_id)


def remove_inventory(apps, schema_editor):
    Inventory = apps.get_model("inventory", "Inventory")
    Inventory.objects.all().delete()


class Migration(migrations.Migration):
    dependencies = [
        ("inventory", "0001_initial"),
        ("catalog", "0001_initial"),
    ]

    operations = [
        migrations.RunPython(backfill_inventory, remove_inventory),
    ]
