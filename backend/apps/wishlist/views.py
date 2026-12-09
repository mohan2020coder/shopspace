"""Wishlist API for the authenticated user."""
from rest_framework import mixins, status, viewsets
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from . import selectors, services
from .serializers import WishlistItemCreateSerializer, WishlistItemSerializer


class WishlistItemViewSet(
    mixins.ListModelMixin,
    viewsets.GenericViewSet,
):
    permission_classes = [IsAuthenticated]
    serializer_class = WishlistItemSerializer
    lookup_field = "product__slug"
    lookup_url_kwarg = "slug"

    def get_queryset(self):
        return selectors.wishlist_queryset().filter(user=self.request.user)

    def create(self, request):
        serializer = WishlistItemCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        item, created = services.add_item(
            request.user,
            serializer.validated_data["product"],
        )
        return Response(
            WishlistItemSerializer(item).data,
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )

    def destroy(self, request, slug=None):
        item = self.get_object()
        services.remove_item(item)
        return Response(status=status.HTTP_204_NO_CONTENT)
