"""Write logic for products and their images."""
from __future__ import annotations

from django.db import transaction
from rest_framework.exceptions import ValidationError

from apps.common.slugs import unique_slug

from .models import Product, ProductImage


def _validate_seller(seller) -> None:
    if getattr(seller, "role", None) != "seller" and not getattr(
        seller, "is_superuser", False
    ):
        raise ValidationError(
            {"seller": "Products must belong to a seller account."}
        )
    if not seller.is_active:
        raise ValidationError({"seller": "This seller account is inactive."})


def _validate_prices(price, compare_at) -> None:
    if price is None or price <= 0:
        raise ValidationError({"price": "Price must be greater than zero."})
    if compare_at is not None and compare_at < price:
        raise ValidationError(
            {
                "compare_at_price": (
                    "Compare-at price must be greater than or equal to the price."
                )
            }
        )


def _ensure_sku_unique(seller, sku: str, *, exclude_pk: int | None = None) -> None:
    queryset = Product.objects.filter(seller=seller, sku=sku)
    if exclude_pk is not None:
        queryset = queryset.exclude(pk=exclude_pk)
    if queryset.exists():
        raise ValidationError(
            {"sku": "This seller already has a product with this SKU."}
        )


def _sync_images(product: Product, images: list[dict]) -> None:
    """Replace a product's images, guaranteeing at most one primary image."""
    product.images.all().delete()
    if not images:
        return

    objects: list[ProductImage] = []
    primary_set = False
    for index, item in enumerate(images):
        data = dict(item)
        is_primary = bool(data.pop("is_primary", False))
        if is_primary and primary_set:
            is_primary = False
        if is_primary:
            primary_set = True
        ordering = data.pop("ordering", index)
        objects.append(
            ProductImage(
                product=product,
                is_primary=is_primary,
                ordering=ordering,
                **data,
            )
        )

    if objects and not primary_set:
        objects[0].is_primary = True
    ProductImage.objects.bulk_create(objects)


@transaction.atomic
def create_product(*, images: list[dict] | None = None, **data) -> Product:
    seller = data.get("seller")
    _validate_seller(seller)
    _validate_prices(data.get("price"), data.get("compare_at_price"))
    _ensure_sku_unique(seller, data.get("sku"))

    slug = (data.pop("slug", "") or "").strip()
    if slug:
        if Product.objects.filter(slug=slug).exists():
            raise ValidationError(
                {"slug": "A product with this slug already exists."}
            )
    else:
        slug = unique_slug(
            Product,
            data["name"],
            max_length=Product._meta.get_field("slug").max_length,
        )

    data["currency"] = (data.get("currency") or "INR").upper()
    product = Product.objects.create(slug=slug, **data)
    _sync_images(product, images or [])
    return product


@transaction.atomic
def update_product(product: Product, data: dict) -> Product:
    data = dict(data)
    images = data.pop("images", None)

    seller = data.get("seller", product.seller)
    if "seller" in data:
        _validate_seller(seller)
    if "sku" in data:
        _ensure_sku_unique(seller, data["sku"], exclude_pk=product.pk)

    slug = data.get("slug")
    if slug:
        clash = Product.objects.filter(slug=slug).exclude(pk=product.pk)
        if clash.exists():
            raise ValidationError(
                {"slug": "A product with this slug already exists."}
            )
    elif "slug" in data:
        data.pop("slug")

    price = data.get("price", product.price)
    compare_at = data.get("compare_at_price", product.compare_at_price)
    _validate_prices(price, compare_at)

    if "currency" in data and data["currency"]:
        data["currency"] = data["currency"].upper()

    for field, value in data.items():
        setattr(product, field, value)
    product.save()

    if images is not None:
        _sync_images(product, images)
    return product


@transaction.atomic
def delete_product(product: Product) -> None:
    product.delete()
