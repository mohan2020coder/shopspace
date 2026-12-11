from django.urls import path
from rest_framework.routers import SimpleRouter

from .views import (
    AdminPaymentViewSet,
    OrderPaymentView,
    PaymentDetailView,
    PaymentWebhookView,
    SandboxPaymentView,
)

app_name = "payments"

router = SimpleRouter()
router.register("admin/payments", AdminPaymentViewSet, basename="admin-payment")

urlpatterns = [
    path(
        "payments/orders/<str:order_number>/",
        OrderPaymentView.as_view(),
        name="order-payment",
    ),
    path(
        "payments/webhooks/<str:provider>/",
        PaymentWebhookView.as_view(),
        name="payment-webhook",
    ),
    path(
        "payments/<str:reference>/",
        PaymentDetailView.as_view(),
        name="payment-detail",
    ),
    path(
        "payments/<str:reference>/sandbox/",
        SandboxPaymentView.as_view(),
        name="payment-sandbox",
    ),
] + router.urls
