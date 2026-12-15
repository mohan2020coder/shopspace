from django.urls import path
from rest_framework.routers import SimpleRouter

from .views import AdminShippingMethodViewSet, ShippingMethodViewSet

app_name = "shipping"

router = SimpleRouter()
router.register("shipping/methods", ShippingMethodViewSet, basename="shipping-method")
router.register("admin/shipping/methods", AdminShippingMethodViewSet, basename="admin-shipping-method")

urlpatterns = router.urls
