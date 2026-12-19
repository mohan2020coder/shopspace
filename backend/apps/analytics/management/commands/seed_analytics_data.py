"""Idempotent demo orders and commissions for Phase 17 analytics testing."""
from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.db.models import Sum
from django.utils import timezone

from apps.catalog.models import Product
from apps.commissions.models import CommissionRecord, Settlement
from apps.orders.models import Order, OrderItem
from apps.sellers.models import SellerProfile

User = get_user_model()


class Command(BaseCommand):
    help = "Seed idempotent demo sales data for Phase 17 reporting and analytics."

    @transaction.atomic
    def handle(self, *args, **options):
        seller = User.objects.filter(email="search-demo@shopsphere.test").first()
        if seller is None:
            raise CommandError("Run seed_search_data first to create the demo seller and catalog.")
        products = list(
            Product.objects.filter(seller=seller, status=Product.Status.ACTIVE).order_by("name")[:8]
        )
        if len(products) < 4:
            raise CommandError("Run seed_search_data first; at least four active demo products are required.")

        profile = SellerProfile.objects.filter(user=seller).first()
        store_name = profile.store_name if profile else "Search Demo Store"
        customer, _ = User.objects.get_or_create(
            email="analytics-demo@shopsphere.test",
            defaults={
                "role": User.Role.CUSTOMER,
                "is_email_verified": True,
                "first_name": "Analytics",
                "last_name": "Demo",
            },
        )
        customer.set_password("Password123!")
        customer.save()

        created = 0
        updated = 0
        now = timezone.now()
        for index in range(14):
            placed_at = now - timedelta(days=index, hours=(index % 6))
            number = f"SS-ANA-DEMO-{index:02d}"
            is_paid = index % 7 != 6
            status = (
                Order.Status.DELIVERED
                if index % 5 != 4
                else Order.Status.CONFIRMED
            )
            payment_status = (
                Order.PaymentStatus.PAID if is_paid else Order.PaymentStatus.UNPAID
            )
            order_defaults = {
                "user": customer,
                "status": status,
                "payment_status": payment_status,
                "paid_at": placed_at + timedelta(hours=1) if is_paid else None,
                "currency": "INR",
                "subtotal": Decimal("0.00"),
                "discount_total": Decimal("0.00"),
                "shipping_total": Decimal("0.00"),
                "total": Decimal("0.00"),
                "shipping_name": "Analytics Demo",
                "shipping_phone": "9999999999",
                "shipping_address1": "12 Demo Street",
                "shipping_city": "Bengaluru",
                "shipping_state": "Karnataka",
                "shipping_postal_code": "560001",
                "shipping_country": "India",
            }
            order, was_created = Order.objects.update_or_create(
                number=number, defaults=order_defaults
            )
            Order.objects.filter(pk=order.pk).update(placed_at=placed_at)
            order.refresh_from_db()
            order_total = Decimal("0.00")
            if was_created:
                for offset in range(1 + index % 3):
                    product = products[(index + offset) % len(products)]
                    quantity = 1 + (index + offset) % 3
                    line_total = product.price * quantity
                    item = OrderItem.objects.create(
                        order=order,
                        product=product,
                        seller=seller,
                        product_name=product.name,
                        product_slug=product.slug,
                        sku=product.sku,
                        seller_name=store_name,
                        currency="INR",
                        base_unit_price=product.price,
                        unit_price=product.price,
                        quantity=quantity,
                        line_subtotal=line_total,
                        discount_amount=Decimal("0.00"),
                        line_total=line_total,
                    )
                    commission_amount = (line_total * Decimal("0.10")).quantize(Decimal("0.01"))
                    CommissionRecord.objects.create(
                        order=order,
                        order_item=item,
                        seller=seller,
                        currency="INR",
                        gross_amount=line_total,
                        commission_rate=Decimal("10.00"),
                        commission_amount=commission_amount,
                        seller_earning=line_total - commission_amount,
                        status=CommissionRecord.Status.PENDING,
                    )
                    order_total += line_total
                created += 1
            else:
                order_total = sum(
                    (item.line_total for item in order.items.all()), Decimal("0.00")
                )
                updated += 1
            order.subtotal = order_total
            order.total = order_total
            order.save(update_fields=["subtotal", "total"])

            if is_paid and index % 5 == 0:
                earning = CommissionRecord.objects.filter(order=order).aggregate(
                    total=Sum("seller_earning")
                )["total"] or Decimal("0.00")
                settlement, _ = Settlement.objects.get_or_create(
                    reference=f"SS-ANA-SET-{number}",
                    defaults={
                        "seller": seller,
                        "status": Settlement.Status.PAID,
                        "currency": "INR",
                        "gross_amount": earning,
                        "commission_amount": Decimal("0.00"),
                        "seller_earning": earning,
                        "paid_at": placed_at + timedelta(days=1),
                    },
                )
                CommissionRecord.objects.filter(order=order).update(
                    settlement=settlement,
                    status=CommissionRecord.Status.SETTLED,
                )

        self.stdout.write(
            self.style.SUCCESS(
                f"Analytics demo seeded: {created} orders created, {updated} already present."
            )
        )
