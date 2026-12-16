from django.urls import reverse
import pytest

from apps.orders.models import Order
from apps.payments.models import Payment


def make_order(user, **kwargs):
    defaults = dict(
        number="SS-RET-1",
        status=Order.Status.DELIVERED,
        payment_status=Order.PaymentStatus.PAID,
        currency="INR",
        subtotal="100.00",
        discount_total="0.00",
        shipping_total="0.00",
        total="100.00",
        shipping_name="A",
        shipping_phone="1",
        shipping_address1="x",
        shipping_city="c",
        shipping_state="s",
        shipping_postal_code="1",
        shipping_country="IN",
    )
    defaults.update(kwargs)
    return Order.objects.create(user=user, **defaults)


@pytest.mark.django_db
def test_customer_can_request_return_for_delivered_paid_order(auth_client, customer):
    order = make_order(customer)
    Payment.objects.create(order=order, provider="sandbox", provider_order_id="o1", amount=order.total, currency=order.currency, status=Payment.Status.PAID)
    auth_client.force_authenticate(user=customer)
    res = auth_client.post(reverse("returns:return-list"), {"order_number": order.number, "reason": "Damaged"}, format="json")
    assert res.status_code == 201
    assert res.data["status"] == "requested"
