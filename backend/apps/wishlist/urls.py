from rest_framework.routers import SimpleRouter

from .views import WishlistItemViewSet

app_name = "wishlist"

router = SimpleRouter()
router.register("wishlist", WishlistItemViewSet, basename="wishlist")

urlpatterns = router.urls
