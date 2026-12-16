import pytest
from django.contrib.auth import get_user_model
from django.urls import reverse

from apps.catalog.models import Product
from apps.orders.models import Order, OrderItem

User = get_user_model()


@pytest.mark.django_db
def test_product_review_list_and_create(api, customer, seller, make_category):
    cat = make_category(name="Audio", slug="audio-r")
    product = Product.objects.create(seller=seller, category=cat, name="Mic", slug="mic-r", sku="MR1", price="10.00", status=Product.Status.ACTIVE)
    # verified purchase via delivered order
    order = Order.objects.create(user=customer, number="SS-R-1", status=Order.Status.DELIVERED, payment_status=Order.PaymentStatus.PAID, currency="INR", subtotal="10.00", total="10.00", shipping_name="A", shipping_phone="1", shipping_address1="x", shipping_city="c", shipping_state="s", shipping_postal_code="1", shipping_country="IN")
    OrderItem.objects.create(order=order, product=product, seller=seller, product_name=product.name, product_slug=product.slug, sku=product.sku, currency="INR", base_unit_price="10.00", unit_price="10.00", quantity=1, line_subtotal="10.00", line_total="10.00")

    url = reverse("reviews:product-reviews", args=[product.slug])
    res = api.get(url)
    assert res.status_code == 200
    assert res.data["summary"]["rating_count"] == 0

    api.force_authenticate(user=customer)
    res = api.post(url, {"rating": 5, "title": "Great", "comment": "Nice"}, format="json")
    assert res.status_code == 201
    assert res.data["is_verified_purchase"] is True

    res = api.get(url)
    assert res.data["summary"]["rating_count"] == 1
    assert res.data["summary"]["rating_average"] == 5.0
