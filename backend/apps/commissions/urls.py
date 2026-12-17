from django.urls import path
from rest_framework.routers import SimpleRouter

from .views import (
    AdminCommissionSummaryView,
    AdminCommissionViewSet,
    AdminSettlementViewSet,
    SellerCommissionSummaryView,
    SellerCommissionViewSet,
    SellerSettlementViewSet,
)

app_name = 'commissions'

router = SimpleRouter()
router.register('seller/commissions', SellerCommissionViewSet, basename='seller-commission')
router.register('seller/settlements', SellerSettlementViewSet, basename='seller-settlement')
router.register('admin/commissions', AdminCommissionViewSet, basename='admin-commission')
router.register('admin/settlements', AdminSettlementViewSet, basename='admin-settlement')

urlpatterns = [
    path('seller/commissions/summary/', SellerCommissionSummaryView.as_view(), name='seller-commission-summary'),
    path('admin/commissions/summary/', AdminCommissionSummaryView.as_view(), name='admin-commission-summary'),
] + router.urls
