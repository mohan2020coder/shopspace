"""Idempotent demo data for Phase 16 search testing."""
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.db import transaction

from apps.brands.models import Brand
from apps.categories.models import Category
from apps.catalog.models import Product, ProductImage
from apps.inventory.models import Inventory
from apps.sellers.models import SellerProfile

User = get_user_model()

CATEGORIES = [
    ("Electronics", "electronics", None),
    ("Audio", "audio", "electronics"),
    ("Headphones", "headphones", "audio"),
    ("Speakers", "speakers", "audio"),
    ("Wearables", "wearables", "electronics"),
    ("Smartwatches", "smartwatches", "wearables"),
    ("Cameras", "cameras", "electronics"),
    ("Laptops", "laptops", "electronics"),
    ("Home & Kitchen", "home-kitchen", None),
    ("Coffee Makers", "coffee-makers", "home-kitchen"),
    ("Fitness", "fitness", None),
    ("Yoga", "yoga", "fitness"),
]

BRANDS = [
    ("Acme", "acme"),
    ("Nova", "nova"),
    ("Sonora", "sonora"),
    ("Lumix", "lumix"),
    ("BrewMaster", "brewmaster"),
    ("TrailFit", "trailfit"),
    ("Zenith", "zenith"),
]

PRODUCTS = [
    dict(name="Acme Studio Headphones", slug="demo-acme-studio-headphones", sku="DEMO-ACM-HP-01", category="headphones", brand="acme", price="2499", compare_at="3499", description="Premium over-ear studio headphones with deep bass and noise isolation.", short="Studio headphones", stock=25, featured=True),
    dict(name="Acme Pocket Speaker", slug="demo-acme-pocket-speaker", sku="DEMO-ACM-SP-01", category="speakers", brand="acme", price="1299", compare_at=None, description="Compact pocket speaker with clear sound and long battery life.", short="Pocket speaker", stock=40),
    dict(name="Nova Wireless Earbuds", slug="demo-nova-wireless-earbuds", sku="DEMO-NOV-EB-01", category="headphones", brand="nova", price="1799", compare_at="2299", description="Lightweight wireless earbuds with touch controls and a charging case.", short="Wireless earbuds", stock=60, featured=True),
    dict(name="Nova Sport Watch", slug="demo-nova-sport-watch", sku="DEMO-NOV-SW-01", category="smartwatches", brand="nova", price="3999", compare_at="4999", description="A GPS sport smartwatch for running, cycling and everyday fitness tracking.", short="Sport smartwatch", stock=18),
    dict(name="Nova Book Laptop", slug="demo-nova-book-laptop", sku="DEMO-NOV-LT-01", category="laptops", brand="nova", price="54999", compare_at=None, description="Thin laptop with a bright display, fast SSD and all-day battery.", short="Slim laptop", stock=7),
    dict(name="Sonora Bluetooth Speaker", slug="demo-sonora-bluetooth-speaker", sku="DEMO-SON-SP-01", category="speakers", brand="sonora", price="2199", compare_at="2799", description="Portable Bluetooth speaker with rich stereo sound and waterproof housing.", short="Bluetooth speaker", stock=30),
    dict(name="Sonora Home Speaker", slug="demo-sonora-home-speaker", sku="DEMO-SON-SP-02", category="speakers", brand="sonora", price="4599", compare_at=None, description="Voice-ready home speaker with multi-room pairing and warm sound.", short="Home speaker", stock=12),
    dict(name="Lumix Mirrorless Camera", slug="demo-lumix-mirrorless-camera", sku="DEMO-LUM-CM-01", category="cameras", brand="lumix", price="42999", compare_at="48999", description="Compact mirrorless camera with a 24MP sensor and 4K video.", short="Mirrorless camera", stock=9, featured=True),
    dict(name="Lumix Action Camera", slug="demo-lumix-action-camera", sku="DEMO-LUM-CM-02", category="cameras", brand="lumix", price="11999", compare_at=None, description="Waterproof action camera for travel, cycling and mountain trails.", short="Action camera", stock=22),
    dict(name="BrewMaster Pour Over Kit", slug="demo-brewmaster-pour-over-kit", sku="DEMO-BRW-CF-01", category="coffee-makers", brand="brewmaster", price="1899", compare_at="2499", description="Pour over coffee kit with dripper, carafe, filters and a recipe guide.", short="Pour over coffee kit", stock=35),
    dict(name="BrewMaster Espresso Maker", slug="demo-brewmaster-espresso-maker", sku="DEMO-BRW-CF-02", category="coffee-makers", brand="brewmaster", price="8999", compare_at=None, description="Compact espresso maker with a milk frother for home baristas.", short="Espresso maker", stock=14),
    dict(name="TrailFit Yoga Mat", slug="demo-trailfit-yoga-mat", sku="DEMO-TRF-YG-01", category="yoga", brand="trailfit", price="999", compare_at="1499", description="Non-slip yoga mat with extra cushioning for home workouts and studio classes.", short="Yoga mat", stock=80),
    dict(name="TrailFit Running Belt", slug="demo-trailfit-running-belt", sku="DEMO-TRF-RN-01", category="fitness", brand="trailfit", price="749", compare_at=None, description="Slim running belt that holds a phone, keys and cards without bouncing.", short="Running belt", stock=95),
    dict(name="TrailFit Resistance Bands", slug="demo-trailfit-resistance-bands", sku="DEMO-TRF-RB-01", category="fitness", brand="trailfit", price="649", compare_at=None, description="Set of resistance bands for strength training, yoga and physical therapy.", short="Resistance bands", stock=120),
    dict(name="Zenith Noise Cancelling Headphones", slug="demo-zenith-noise-cancelling-headphones", sku="DEMO-ZEN-HP-01", category="headphones", brand="zenith", price="3299", compare_at="3999", description="Over-ear headphones with active noise cancelling for travel and office work.", short="Noise cancelling headphones", stock=20),
    dict(name="Zenith Smartwatch Ultra", slug="demo-zenith-smartwatch-ultra", sku="DEMO-ZEN-SW-01", category="smartwatches", brand="zenith", price="6499", compare_at=None, description="Rugged smartwatch with GPS, heart rate tracking and a bright always-on display.", short="Smartwatch ultra", stock=11),
    dict(name="Zenith Portrait Camera", slug="demo-zenith-portrait-camera", sku="DEMO-ZEN-CM-01", category="cameras", brand="zenith", price="27999", compare_at="32999", description="Portrait camera with a fast prime lens and natural skin tones.", short="Portrait camera", stock=6),
    dict(name="Acme Coffee Grinder", slug="demo-acme-coffee-grinder", sku="DEMO-ACM-CF-01", category="coffee-makers", brand="acme", price="2299", compare_at=None, description="Burr coffee grinder with consistent grind settings for pour over and espresso.", short="Coffee grinder", stock=27),
    dict(name="Nova Smart Scale", slug="demo-nova-smart-scale", sku="DEMO-NOV-FT-01", category="fitness", brand="nova", price="1299", compare_at="1599", description="Smart scale that syncs body composition trends to your phone.", short="Smart scale", stock=45),
    dict(name="Sonora Earbuds Pro", slug="demo-sonora-earbuds-pro", sku="DEMO-SON-EB-01", category="headphones", brand="sonora", price="2499", compare_at="2999", description="Wireless earbuds with adaptive noise cancelling and crystal-clear calls.", short="Earbuds pro", stock=33),
]


class Command(BaseCommand):
    help = "Seed idempotent demo products for Phase 16 search testing."

    @transaction.atomic
    def handle(self, *args, **options):
        seller_user, _ = User.objects.get_or_create(
            email="search-demo@shopsphere.test",
            defaults={
                "role": User.Role.SELLER,
                "is_email_verified": True,
                "first_name": "Search",
                "last_name": "Demo",
            },
        )
        seller_user.set_password("Password123!")
        seller_user.save()
        profile, _ = SellerProfile.objects.update_or_create(
            user=seller_user,
            defaults={
                "store_name": "Search Demo Store",
                "slug": "search-demo-store",
                "status": SellerProfile.Status.APPROVED,
                "support_email": seller_user.email,
                "approved_at": seller_user.date_joined,
                "description": "Demo catalog for advanced search testing.",
            },
        )

        categories = {}
        for name, slug, parent_slug in CATEGORIES:
            categories[slug], _ = Category.objects.update_or_create(
                slug=slug,
                defaults={"name": name, "parent": categories.get(parent_slug) if parent_slug else None, "is_active": True},
            )

        brands = {}
        for name, slug in BRANDS:
            brands[slug], _ = Brand.objects.update_or_create(slug=slug, defaults={"name": name, "is_active": True})

        created = 0
        updated = 0
        for item in PRODUCTS:
            slug = item["slug"]
            defaults = {
                "seller": seller_user,
                "category": categories[item["category"]],
                "brand": brands[item["brand"]],
                "name": item["name"],
                "sku": item["sku"],
                "short_description": item["short"],
                "description": item["description"],
                "price": Decimal(item["price"]),
                "compare_at_price": Decimal(item.get("compare_at_price")) if item.get("compare_at_price") else None,
                "currency": "INR",
                "status": Product.Status.ACTIVE,
                "is_featured": bool(item.get("featured", False)),
            }
            product, was_created = Product.objects.update_or_create(slug=slug, defaults=defaults)
            image, _ = ProductImage.objects.get_or_create(
                product=product,
                image_url=f"https://example.com/search-demo/{slug}.jpg",
                defaults={"alt_text": item["short"], "is_primary": True, "ordering": 0},
            )
            inventory, _ = Inventory.objects.get_or_create(product=product)
            inventory.quantity = item.get("stock", 10)
            inventory.reserved_quantity = 0
            inventory.low_stock_threshold = 5
            inventory.track_inventory = True
            inventory.allow_backorder = False
            inventory.save()
            if was_created:
                created += 1
            else:
                updated += 1

        self.stdout.write(self.style.SUCCESS(f"Search demo seeded: {created} created, {updated} updated, {len(PRODUCTS)} products total."))
        self.stdout.write("Try: /products?q=acme, ?q=nova, ?q=camera, ?q=coffee, and header autocomplete.")
