"""Notification API and signal tests."""
import pytest
from django.core import mail

from apps.catalog.models import Product
from apps.notifications.models import Notification
from apps.notifications.services import notify_user


def test_notification_api_list_read_and_read_all(api, customer, other_seller):
    notify_user(user=customer, type=Notification.Type.GENERIC, title="Hello", body="First")
    notify_user(user=other_seller, type=Notification.Type.GENERIC, title="Other user", body="Hidden")

    api.force_authenticate(customer)
    response = api.get("/api/notifications/")
    assert response.status_code == 200
    data = response.json()
    assert data["unread_count"] == 1
    assert len(data["results"]) == 1
    assert data["results"][0]["title"] == "Hello"

    other = Notification.objects.get(user=other_seller)
    response = api.post(f"/api/notifications/{other.pk}/read/")
    assert response.status_code == 404

    notification = Notification.objects.get(user=customer)
    response = api.post(f"/api/notifications/{notification.pk}/read/")
    assert response.status_code == 200
    notification.refresh_from_db()
    assert notification.is_read is True
    assert notification.read_at is not None

    response = api.get("/api/notifications/unread-count/")
    assert response.json() == {"unread_count": 0}

    notify_user(user=customer, type=Notification.Type.GENERIC, title="Second")
    response = api.post("/api/notifications/read-all/")
    assert response.status_code == 200
    assert not Notification.objects.filter(user=customer, is_read=False).exists()


def test_notifications_require_authentication(api):
    assert api.get("/api/notifications/").status_code == 401
    assert api.get("/api/notifications/unread-count/").status_code == 401
    assert api.post("/api/notifications/read-all/").status_code == 401


@pytest.mark.django_db
def test_product_review_workflow_notifications(tmp_path, admin, seller, make_category, make_product):
    category = make_category()
    product = make_product(seller, category, status=Product.Status.DRAFT)

    # Seller submits for review -> admins are notified, no email required here.
    product.status = Product.Status.PENDING
    product.save()
    assert Notification.objects.filter(
        user=admin,
        type=Notification.Type.PRODUCT_STATUS,
        data__product=product.slug,
    ).exists()

    Notification.objects.all().delete()
    mail.outbox.clear()

    # Admin approves -> seller gets in-app notification + eager email.
    product.status = Product.Status.ACTIVE
    product.save()
    seller_notification = Notification.objects.get(
        user=seller, type=Notification.Type.PRODUCT_STATUS
    )
    assert seller_notification.data["status"] == Product.Status.ACTIVE
    assert len(mail.outbox) == 1
    assert mail.outbox[0].to == [seller.email]

    Notification.objects.all().delete()
    product.status = Product.Status.REJECTED
    product.save()
    assert Notification.objects.filter(
        user=seller,
        type=Notification.Type.PRODUCT_STATUS,
        data__status=Product.Status.REJECTED,
    ).exists()
