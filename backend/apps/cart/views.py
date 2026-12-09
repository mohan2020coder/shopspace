"""Cart API for the authenticated user's single open cart."""
from rest_framework import status, viewsets
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from . import selectors, services
from .serializers import (
    CartItemCreateSerializer,
    CartItemUpdateSerializer,
    CartSerializer,
)


def _cart_response(user, status_code: int = status.HTTP_200_OK) -> Response:
    cart = selectors.get_cart(user)
    if cart is None:
        cart = services.get_or_create_cart(user)
        cart = selectors.get_cart(user)
    return Response(CartSerializer(cart).data, status=status_code)


class CartViewSet(viewsets.GenericViewSet):
    permission_classes = [IsAuthenticated]

    def list(self, request):
        services.get_or_create_cart(request.user)
        return _cart_response(request.user)

    def destroy(self, request):
        services.clear_cart(request.user)
        return Response(status=status.HTTP_204_NO_CONTENT)

    def add_item(self, request):
        serializer = CartItemCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        services.add_item(
            request.user,
            serializer.validated_data["product"],
            serializer.validated_data["quantity"],
        )
        return _cart_response(request.user, status.HTTP_201_CREATED)

    def item_detail(self, request, item_id=None):
        if request.method == "DELETE":
            services.remove_item(request.user, int(item_id))
            return _cart_response(request.user)

        serializer = CartItemUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        services.update_item(
            request.user,
            int(item_id),
            serializer.validated_data["quantity"],
        )
        return _cart_response(request.user)
