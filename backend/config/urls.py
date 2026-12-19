"""Root URL configuration."""
from django.contrib import admin
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/auth/", include("apps.accounts.urls")),
    path("api/", include("apps.common.urls")),
    path("api/", include("apps.categories.urls")),
    path("api/", include("apps.brands.urls")),
    path("api/", include("apps.catalog.urls")),
    path("api/", include("apps.sellers.urls")),
    path("api/", include("apps.inventory.urls")),
    path("api/", include("apps.cart.urls")),
    path("api/", include("apps.wishlist.urls")),
    path("api/", include("apps.promotions.urls")),
    path("api/", include("apps.orders.urls")),
    path("api/", include("apps.payments.urls")),
    path("api/", include("apps.shipping.urls")),
    path("api/", include("apps.returns.urls")),
    path("api/", include("apps.reviews.urls")),
    path("api/", include("apps.commissions.urls")),
    path("api/", include("apps.notifications.urls")),
    path("api/", include("apps.analytics.urls")),
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path(
        "api/docs/",
        SpectacularSwaggerView.as_view(url_name="schema"),
        name="swagger-ui",
    ),
]
