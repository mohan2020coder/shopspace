from rest_framework.routers import SimpleRouter

from .views import SellerViewSet

app_name = "sellers"

router = SimpleRouter()
router.register("sellers", SellerViewSet, basename="seller")

urlpatterns = router.urls
