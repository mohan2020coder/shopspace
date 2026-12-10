"""Admin-only promotion and coupon management API."""
from rest_framework import viewsets

from apps.accounts.permissions import IsAdminRole

from . import selectors
from .models import Coupon, Promotion
from .serializers import CouponSerializer, PromotionSerializer


class PromotionViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAdminRole]
    serializer_class = PromotionSerializer
    lookup_field = "slug"

    def get_queryset(self):
        return selectors.filter_promotions(
            selectors.promotion_queryset(),
            self.request.query_params,
        )


class CouponViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAdminRole]
    serializer_class = CouponSerializer

    def get_queryset(self):
        return selectors.filter_coupons(
            selectors.coupon_queryset(),
            self.request.query_params,
        )
