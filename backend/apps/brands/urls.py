from rest_framework.routers import SimpleRouter

from .views import BrandViewSet

app_name = "brands"

router = SimpleRouter()
router.register("brands", BrandViewSet, basename="brand")

urlpatterns = router.urls
