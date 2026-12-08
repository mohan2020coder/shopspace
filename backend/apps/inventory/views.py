"""Inventory API: admins see everything, sellers see their own products."""
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.common.roles import user_is_admin
from apps.sellers.permissions import (
    IsAdminOrApprovedSeller,
    IsAdminOrSeller,
)

from . import selectors, services
from .serializers import (
    InventoryAdjustSerializer,
    InventoryReadSerializer,
    InventoryWriteSerializer,
)


class InventoryViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.UpdateModelMixin,
    viewsets.GenericViewSet,
):
    lookup_field = "product__slug"
    lookup_url_kwarg = "slug"

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [IsAdminOrSeller()]
        return [IsAdminOrApprovedSeller()]

    def get_queryset(self):
        admin = user_is_admin(self.request.user)
        queryset = selectors.inventory_queryset()
        if not admin:
            queryset = queryset.filter(product__seller=self.request.user)
        return selectors.filter_inventory(
            queryset,
            self.request.query_params,
            allow_seller_filter=admin,
        )

    def get_serializer_class(self):
        if self.action == "adjust":
            return InventoryAdjustSerializer
        if self.action in ("update", "partial_update"):
            return InventoryWriteSerializer
        return InventoryReadSerializer

    def _read(self, instance):
        return InventoryReadSerializer(instance)

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop("partial", False)
        instance = self.get_object()
        serializer = InventoryWriteSerializer(
            instance,
            data=request.data,
            partial=partial,
            context=self.get_serializer_context(),
        )
        serializer.is_valid(raise_exception=True)
        inventory = serializer.save()
        return Response(self._read(inventory).data)

    @action(detail=True, methods=["post"])
    def adjust(self, request, slug=None):
        instance = self.get_object()
        serializer = InventoryAdjustSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        inventory = services.adjust_quantity(
            instance,
            serializer.validated_data["quantity_delta"],
            user=request.user,
            note=serializer.validated_data.get("reason", ""),
        )
        return Response(self._read(inventory).data, status=status.HTTP_200_OK)
