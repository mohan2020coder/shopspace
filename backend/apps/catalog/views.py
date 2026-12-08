"""Product API: public browsing plus admin-only management."""
from rest_framework import status, viewsets
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from apps.accounts.permissions import IsAdminRole
from apps.common.pagination import DefaultPagination
from apps.common.roles import user_is_admin

from . import selectors, services
from .serializers import (
    ProductDetailSerializer,
    ProductListSerializer,
    ProductWriteSerializer,
)


class ProductViewSet(viewsets.ModelViewSet):
    lookup_field = "slug"
    pagination_class = DefaultPagination

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [AllowAny()]
        return [IsAdminRole()]

    def get_queryset(self):
        admin = user_is_admin(self.request.user)
        queryset = selectors.product_queryset(include_all=admin)
        return selectors.filter_products(
            queryset, self.request.query_params, allow_status=admin
        )

    def get_serializer_class(self):
        if self.action == "list":
            return ProductListSerializer
        if self.action in ("create", "update", "partial_update"):
            return ProductWriteSerializer
        return ProductDetailSerializer

    def _detail(self, instance):
        fresh = selectors.product_queryset(include_all=True).get(pk=instance.pk)
        return ProductDetailSerializer(
            fresh, context=self.get_serializer_context()
        )

    def create(self, request, *args, **kwargs):
        serializer = ProductWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        product = serializer.save()
        return Response(
            self._detail(product).data, status=status.HTTP_201_CREATED
        )

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop("partial", False)
        instance = self.get_object()
        serializer = ProductWriteSerializer(
            instance, data=request.data, partial=partial
        )
        serializer.is_valid(raise_exception=True)
        product = serializer.save()
        return Response(self._detail(product).data)

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        services.delete_product(instance)
        return Response(status=status.HTTP_204_NO_CONTENT)
