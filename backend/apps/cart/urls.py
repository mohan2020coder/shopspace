from django.urls import path

from .views import CartViewSet

app_name = "cart"

urlpatterns = [
    path(
        "cart/",
        CartViewSet.as_view({"get": "list", "delete": "destroy"}),
        name="cart-list",
    ),
    path(
        "cart/items/",
        CartViewSet.as_view({"post": "add_item"}),
        name="cart-add-item",
    ),
    path(
        "cart/items/<int:item_id>/",
        CartViewSet.as_view(
            {"patch": "item_detail", "delete": "item_detail"}
        ),
        name="cart-item-detail",
    ),
    path(
        "cart/coupon/",
        CartViewSet.as_view(
            {"post": "apply_coupon", "delete": "remove_coupon"}
        ),
        name="cart-coupon",
    ),
    path(
        "cart/shipping/",
        CartViewSet.as_view({"post": "set_shipping_method"}),
        name="cart-shipping",
    ),
]
