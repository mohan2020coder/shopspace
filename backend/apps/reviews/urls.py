from django.urls import path

from .views import MyReviewsView, ProductReviewListCreateView, ReviewDetailView

app_name = "reviews"

urlpatterns = [
    path("products/<slug:slug>/reviews/", ProductReviewListCreateView.as_view(), name="product-reviews"),
    path("reviews/<int:pk>/", ReviewDetailView.as_view(), name="review-detail"),
    path("my/reviews/", MyReviewsView.as_view(), name="my-reviews"),
]
