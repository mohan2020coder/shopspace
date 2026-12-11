"""Payment creation, sandbox completion and webhook integrity tests."""
import json
from decimal import Decimal

import pytest
from django.contrib.auth import get_user_model
from django.urls import reverse

from apps.orders.models import Order
from apps.payments.models import Payment, PaymentEvent
from apps.payments.providers import get_provider

User = get_user_model()

SHIPPING = {
    "shipping_name": "Ada Lovelace",
    "shipping_phone": "9876543210",
    "shipping_address1": "12 Analytical Engine Road",
    "shipping_address2": "Flat 4B",
    "shipping_city": "Bengaluru",
    "shipping_state": "Karnataka",
    "shipping_postal_code": "560001",
    "shipping_country": "India",
    "customer_note": "",
}

CREATE_PAYMENT = "payments:order-payment"
PAYMENT_DETAIL = "payments:payment-detail"
SANDBOX = "payments:payment-sandbox"
WEBHOOK = "payments:payment-webhook"
ADMIN_PAYMENTS = "payments:admin-payment-list"
CANCEL_ORDER = "orders:order-cancel"


def make_order(customer, number="SS-20261211-PAY001", **kwargs):
    defaults = {
        "subtotal": Decimal("250.00"),
        "total": Decimal("250.00"),
        "currency": "INR",
    }
    defaults.update(kwargs)
    return Order.objects.create(
        number=number,
        user=customer,
        **SHIPPING,
        **defaults,
    )


def create_payment(api, order):
    return api.post(reverse(CREATE_PAYMENT, args=[order.number]))


def simulate(api, payment, outcome="success"):
    return api.post(
        reverse(SANDBOX, args=[payment.reference]),
        {"outcome": outcome},
        format="json",
    )


@pytest.mark.django_db
def test_payment_intent_is_idempotent_and_server_priced(api, customer):
    order = make_order(customer, total=Decimal("399.00"))
    api.force_authenticate(customer)

    first = create_payment(api, order)
    assert first.status_code == 201, first.json()
    body = first.json()
    assert body["amount"] == "399.00"
    assert body["currency"] == "INR"
    assert body["provider"] == "sandbox"
    assert body["status"] == "created"
    assert body["checkout"]["mode"] == "sandbox"

    second = create_payment(api, order)
    assert second.status_code == 201, second.json()
    assert second.json()["reference"] == body["reference"]
    assert Payment.objects.filter(order=order).count() == 1

    order.refresh_from_db()
    assert order.payment_status == Order.PaymentStatus.PENDING

    other = User.objects.create_user(email="other.pay@example.com", password="x")
    api.force_authenticate(other)
    assert create_payment(api, order).status_code == 404
    assert (
        api.get(reverse(PAYMENT_DETAIL, args=[body["reference"]])).status_code
        == 404
    )


@pytest.mark.django_db
def test_sandbox_success_marks_payment_paid_and_confirms_order(api, customer):
    order = make_order(customer)
    api.force_authenticate(customer)
    payment = create_payment(api, order).json()
    order.refresh_from_db()
    assert order.payment_status == Order.PaymentStatus.PENDING

    response = simulate(api, Payment.objects.get(reference=payment["reference"]))
    assert response.status_code == 200, response.json()
    assert response.json()["status"] == "paid"
    assert response.json()["method"] == "card"

    order.refresh_from_db()
    assert order.status == Order.Status.CONFIRMED
    assert order.payment_status == Order.PaymentStatus.PAID
    assert order.paid_at is not None
    assert PaymentEvent.objects.filter(status=PaymentEvent.Status.PROCESSED).count() == 1

    again = create_payment(api, order)
    assert again.status_code == 400
    assert "detail" in again.json()


@pytest.mark.django_db
def test_sandbox_failure_can_be_retried(api, customer):
    order = make_order(customer)
    api.force_authenticate(customer)
    first = create_payment(api, order).json()

    failed = simulate(api, Payment.objects.get(reference=first["reference"]), "failure")
    assert failed.status_code == 200, failed.json()
    assert failed.json()["status"] == "failed"
    assert failed.json()["failure_code"] == "card_declined"

    order.refresh_from_db()
    assert order.status == Order.Status.PENDING
    assert order.payment_status == Order.PaymentStatus.FAILED

    retry = create_payment(api, order)
    assert retry.status_code == 201
    assert retry.json()["reference"] != first["reference"]
    assert Payment.objects.filter(order=order).count() == 2

    success = simulate(api, Payment.objects.get(reference=retry.json()["reference"]))
    assert success.status_code == 200
    order.refresh_from_db()
    assert order.status == Order.Status.CONFIRMED
    assert order.payment_status == Order.PaymentStatus.PAID


@pytest.mark.django_db
def test_webhook_signature_and_replay_are_enforced(api, customer):
    order = make_order(customer)
    api.force_authenticate(customer)
    payment = Payment.objects.get(
        reference=create_payment(api, order).json()["reference"]
    )
    provider = get_provider("sandbox")
    body = provider.build_event(payment, "success")
    signature = provider.sign(body)

    bad = api.post(
        reverse(WEBHOOK, args=["sandbox"]),
        body,
        content_type="application/json",
        HTTP_X_PAYMENT_SIGNATURE="not-valid",
    )
    assert bad.status_code == 401
    assert PaymentEvent.objects.count() == 0

    first = api.post(
        reverse(WEBHOOK, args=["sandbox"]),
        body,
        content_type="application/json",
        HTTP_X_PAYMENT_SIGNATURE=signature,
    )
    assert first.status_code == 200, first.json()
    assert first.json()["status"] == "processed"

    second = api.post(
        reverse(WEBHOOK, args=["sandbox"]),
        body,
        content_type="application/json",
        HTTP_X_PAYMENT_SIGNATURE=signature,
    )
    assert second.status_code == 200, second.json()
    assert second.json()["status"] == "ignored"

    payment.refresh_from_db()
    order.refresh_from_db()
    assert payment.status == Payment.Status.PAID
    assert order.payment_status == Order.PaymentStatus.PAID
    assert PaymentEvent.objects.count() == 1


@pytest.mark.django_db
def test_webhook_ignores_amount_mismatch(api, customer):
    order = make_order(customer)
    api.force_authenticate(customer)
    payment = Payment.objects.get(
        reference=create_payment(api, order).json()["reference"]
    )
    provider = get_provider("sandbox")
    payload = json.loads(provider.build_event(payment, "success"))
    payload["data"]["payment"]["amount"] = "1.00"
    body = json.dumps(payload, separators=(",", ":")).encode("utf-8")

    response = api.post(
        reverse(WEBHOOK, args=["sandbox"]),
        body,
        content_type="application/json",
        HTTP_X_PAYMENT_SIGNATURE=provider.sign(body),
    )
    assert response.status_code == 200, response.json()

    payment.refresh_from_db()
    order.refresh_from_db()
    assert payment.status == Payment.Status.CREATED
    assert order.payment_status == Order.PaymentStatus.PENDING
    assert PaymentEvent.objects.get().status == PaymentEvent.Status.IGNORED


@pytest.mark.django_db
def test_zero_total_order_is_paid_without_provider(api, customer):
    order = make_order(
        customer,
        number="SS-20261211-FREE01",
        subtotal=Decimal("0.00"),
        total=Decimal("0.00"),
    )
    api.force_authenticate(customer)

    response = create_payment(api, order)
    assert response.status_code == 201, response.json()
    assert response.json()["status"] == "paid"
    assert response.json()["method"] == "free"

    order.refresh_from_db()
    assert order.status == Order.Status.CONFIRMED
    assert order.payment_status == Order.PaymentStatus.PAID


@pytest.mark.django_db
def test_cancelled_order_cannot_start_payment(api, customer):
    order = make_order(customer, status=Order.Status.CANCELLED)
    api.force_authenticate(customer)

    response = create_payment(api, order)
    assert response.status_code == 400
    assert "detail" in response.json()


@pytest.mark.django_db
def test_cancelling_order_cancels_open_payment(api, customer):
    order = make_order(customer)
    api.force_authenticate(customer)
    reference = create_payment(api, order).json()["reference"]

    response = api.post(
        reverse(CANCEL_ORDER, args=[order.number]),
        {"reason": "Changed my mind"},
        format="json",
    )
    assert response.status_code == 200, response.json()
    payment = Payment.objects.get(reference=reference)
    assert payment.status == Payment.Status.CANCELLED


@pytest.mark.django_db
def test_admin_payment_reporting_and_permissions(api, customer, admin):
    first = make_order(customer, number="SS-20261211-ADM001")
    second = make_order(customer, number="SS-20261211-ADM002")
    api.force_authenticate(customer)
    first_payment = create_payment(api, first).json()
    simulate(api, Payment.objects.get(reference=first_payment["reference"]))
    create_payment(api, second)

    assert api.get(reverse(ADMIN_PAYMENTS)).status_code == 403

    api.force_authenticate(admin)
    listing = api.get(reverse(ADMIN_PAYMENTS))
    assert listing.status_code == 200
    assert listing.json()["count"] == 2

    paid = api.get(reverse(ADMIN_PAYMENTS), {"status": "paid"})
    assert paid.status_code == 200
    assert paid.json()["count"] == 1
    assert paid.json()["results"][0]["customer"]["email"] == customer.email

    detail = api.get(
        reverse("payments:admin-payment-detail", args=[first_payment["reference"]])
    )
    assert detail.status_code == 200, detail.json()
    assert detail.json()["order_status"] == "confirmed"
