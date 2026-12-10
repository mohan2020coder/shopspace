from rest_framework.routers import SimpleRouter

from .views import CouponViewSet, PromotionViewSet

app_name = "promotions"

router = SimpleRouter()
router.register("promotions", PromotionViewSet, basename="promotion")
router.register("coupons", CouponViewSet, basename="coupon")

urlpatterns = router.urls
