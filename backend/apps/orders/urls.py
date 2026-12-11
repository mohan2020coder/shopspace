from rest_framework.routers import SimpleRouter

from .views import AdminOrderViewSet, CustomerOrderViewSet, SellerOrderViewSet

app_name = "orders"

router = SimpleRouter()
router.register("orders", CustomerOrderViewSet, basename="order")
router.register("admin/orders", AdminOrderViewSet, basename="admin-order")
router.register("seller/orders", SellerOrderViewSet, basename="seller-order")

urlpatterns = router.urls
