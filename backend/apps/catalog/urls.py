from rest_framework.routers import SimpleRouter

from .views import ProductViewSet

app_name = "catalog"

router = SimpleRouter()
router.register("products", ProductViewSet, basename="product")

urlpatterns = router.urls
