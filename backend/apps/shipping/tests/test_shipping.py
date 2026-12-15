import pytest
from decimal import Decimal
from django.urls import reverse
from apps.shipping.models import ShippingMethod, Shipment

pytestmark = pytest.mark.django_db

def test_shipping_methods_quote_endpoint(api_client):
    ShippingMethod.objects.create(name="Standard", code="standard", rate=Decimal("50.00"), currency="INR")
    ShippingMethod.objects.create(name="Express", code="express", rate=Decimal("120.00"), currency="INR", ordering=1)
    r = api_client.get("/api/shipping/methods/quote/?currency=INR&subtotal=500")
    assert r.status_code == 200
    data = r.json()
    assert data["selected_code"] == "standard"
    assert data["methods"][0]["shipping_total"] == "50.00"


def test_shipping_quote_free_threshold(api_client):
    ShippingMethod.objects.create(name="Standard", code="standard", rate=Decimal("50.00"), currency="INR", free_shipping_threshold=Decimal("1000.00"))
    r = api_client.get("/api/shipping/methods/quote/?currency=INR&subtotal=1200")
    assert r.status_code == 200
    assert r.json()["shipping_total"] == "0.00"


def test_checkout_persists_shipping_and_creates_shipment_on_ship(auth_client, customer, product_factory, cart_factory, cart_item_factory):
    product = product_factory(price=Decimal("200.00"), currency="INR")
    from apps.inventory.models import Inventory
    inv = Inventory.objects.get(product=product)
    inv.quantity = 10
    inv.save()
    cart = cart_factory(user=customer)
    cart_item_factory(cart=cart, product=product, quantity=1)
    method = ShippingMethod.objects.create(name="Standard", code="standard", rate=Decimal("40.00"), currency="INR")
    # set shipping on cart
    r = auth_client(customer).post("/api/cart/shipping/", {"code":"standard"}, format="json")
    assert r.status_code == 200
    r = auth_client(customer).post("/api/orders/checkout/", {
        "shipping_name":"A","shipping_phone":"1","shipping_address1":"x","shipping_city":"c","shipping_state":"s","shipping_postal_code":"1","shipping_country":"IN"
    }, format="json")
    assert r.status_code == 201
    order = r.json()
    assert order["shipping_total"] == "40.00"
    assert order["total"] == "240.00"
    assert order["shipping_method_code"] == "standard"

    # admin confirms then ships
    from django.contrib.auth import get_user_model
    User = get_user_model()
    admin = User.objects.create_superuser(email="admin-ship@test.com", password="Pass12345!")
    # move to confirmed
    r2 = auth_client(admin).post(f"/api/admin/orders/{order['number']}/status/", {"status":"confirmed"}, format="json")
    assert r2.status_code == 200
    r3 = auth_client(admin).post(f"/api/admin/orders/{order['number']}/status/", {"status":"processing"}, format="json")
    assert r3.status_code == 200
    r4 = auth_client(admin).post(f"/api/admin/orders/{order['number']}/status/", {"status":"shipped","carrier":"DHL","tracking_number":"TRK123"}, format="json")
    assert r4.status_code == 200
    body = r4.json()
    assert body["shipment"]["tracking_number"] == "TRK123"
    assert body["shipment"]["status"] == "in_transit"
