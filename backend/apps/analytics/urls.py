from django.urls import path

from .views import (
    AdminAnalyticsExportView,
    AdminAnalyticsView,
    SellerAnalyticsExportView,
    SellerAnalyticsView,
)

app_name = "analytics"

urlpatterns = [
    path("admin/analytics/", AdminAnalyticsView.as_view(), name="admin-analytics"),
    path(
        "admin/analytics/export/",
        AdminAnalyticsExportView.as_view(),
        name="admin-analytics-export",
    ),
    path("seller/analytics/", SellerAnalyticsView.as_view(), name="seller-analytics"),
    path(
        "seller/analytics/export/",
        SellerAnalyticsExportView.as_view(),
        name="seller-analytics-export",
    ),
]
