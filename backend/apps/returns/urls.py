from rest_framework.routers import SimpleRouter

from .views import AdminReturnViewSet, CustomerReturnViewSet, SellerReturnViewSet

app_name = "returns"

router = SimpleRouter()
router.register("returns", CustomerReturnViewSet, basename="return")
router.register("admin/returns", AdminReturnViewSet, basename="admin-return")
router.register("seller/returns", SellerReturnViewSet, basename="seller-return")

urlpatterns = router.urls
