"""Customer checkout, admin order management and seller order views."""
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.accounts.permissions import IsAdminRole
from apps.common.pagination import DefaultPagination
from apps.sellers.permissions import IsApprovedSeller
from apps.shipping import services as shipping_services
from apps.shipping.serializers import ShipmentSerializer

from . import selectors, services
from .serializers import (
    CancelOrderSerializer,
    CheckoutSerializer,
    OrderSerializer,
    OrderShipmentUpdateSerializer,
    OrderStatusSerializer,
    SellerOrderSerializer,
)


class CustomerOrderViewSet(viewsets.GenericViewSet):
    permission_classes = [IsAuthenticated]
    pagination_class = DefaultPagination
    serializer_class = OrderSerializer
    lookup_field = "number"

    def get_queryset(self):
        return selectors.filter_orders(
            selectors.customer_orders(self.request.user),
            self.request.query_params,
        )

    def list(self, request):
        page = self.paginate_queryset(self.get_queryset())
        serializer = self.get_serializer(page, many=True)
        return self.get_paginated_response(serializer.data)

    def retrieve(self, request, number=None):
        return Response(self.get_serializer(self.get_object()).data)

    @action(detail=False, methods=["post"], url_path="checkout")
    def checkout(self, request):
        serializer = CheckoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        order = services.checkout(request.user, serializer.validated_data)
        return Response(
            OrderSerializer(order).data,
            status=status.HTTP_201_CREATED,
        )

    @action(detail=True, methods=["post"])
    def cancel(self, request, number=None):
        order = self.get_object()
        serializer = CancelOrderSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        services.update_status(
            order,
            "cancelled",
            user=request.user,
            reason=serializer.validated_data.get("reason", ""),
        )
        order = self.get_queryset().get(pk=order.pk)
        return Response(self.get_serializer(order).data)


class AdminOrderViewSet(viewsets.GenericViewSet):
    permission_classes = [IsAdminRole]
    pagination_class = DefaultPagination
    serializer_class = OrderSerializer
    lookup_field = "number"

    def get_queryset(self):
        return selectors.filter_orders(
            selectors.admin_orders(),
            self.request.query_params,
        )

    def list(self, request):
        page = self.paginate_queryset(self.get_queryset())
        serializer = self.get_serializer(page, many=True)
        return self.get_paginated_response(serializer.data)

    def retrieve(self, request, number=None):
        return Response(self.get_serializer(self.get_object()).data)

    @action(detail=True, methods=["post"])
    def status(self, request, number=None):
        order = self.get_object()
        serializer = OrderStatusSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        new_status = serializer.validated_data["status"]
        shipment_data = {k: v for k, v in serializer.validated_data.items() if k != "status" and v not in ("", None)}
        services.update_status(order, new_status, user=request.user)
        order = self.get_queryset().get(pk=order.pk)
        if new_status in {"shipped", "delivered"}:
            shipping_services.apply_order_status(order, new_status, user=request.user, shipment_data=shipment_data)
            order = self.get_queryset().get(pk=order.pk)
        return Response(self.get_serializer(order).data)

    @action(detail=True, methods=["patch", "get"], url_path="shipment")
    def shipment(self, request, number=None):
        order = self.get_object()
        if request.method == "GET":
            shipment = getattr(order, "shipment", None)
            return Response(ShipmentSerializer(shipment).data if shipment else None)
        serializer = OrderShipmentUpdateSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        shipping_services.update_shipment(order, user=request.user, data=serializer.validated_data)
        order = self.get_queryset().get(pk=order.pk)
        return Response(self.get_serializer(order).data)


class SellerOrderViewSet(viewsets.GenericViewSet):
    permission_classes = [IsApprovedSeller]
    pagination_class = DefaultPagination
    serializer_class = SellerOrderSerializer
    lookup_field = "number"

    def get_queryset(self):
        return selectors.filter_orders(
            selectors.seller_order_queryset(self.request.user),
            self.request.query_params,
        )

    def list(self, request):
        page = self.paginate_queryset(self.get_queryset())
        serializer = self.get_serializer(page, many=True)
        return self.get_paginated_response(serializer.data)

    def retrieve(self, request, number=None):
        return Response(self.get_serializer(self.get_object()).data)

    @action(detail=True, methods=["post"])
    def status(self, request, number=None):
        order = self.get_object()
        if not selectors.seller_can_manage(order, request.user):
            raise PermissionDenied(
                "This order contains items from other sellers. "
                "Only an admin can change its status."
            )
        serializer = OrderStatusSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        new_status = serializer.validated_data["status"]
        shipment_data = {k: v for k, v in serializer.validated_data.items() if k != "status" and v not in ("", None)}
        services.update_status(order, new_status, user=request.user)
        order = self.get_queryset().get(pk=order.pk)
        if new_status in {"shipped", "delivered"}:
            shipping_services.apply_order_status(order, new_status, user=request.user, shipment_data=shipment_data)
            order = self.get_queryset().get(pk=order.pk)
        return Response(self.get_serializer(order).data)

    @action(detail=True, methods=["patch", "get"], url_path="shipment")
    def shipment(self, request, number=None):
        order = self.get_object()
        if not selectors.seller_can_manage(order, request.user):
            raise PermissionDenied("This order contains items from other sellers. Only an admin can update its shipment.")
        if request.method == "GET":
            shipment = getattr(order, "shipment", None)
            return Response(ShipmentSerializer(shipment).data if shipment else None)
        serializer = OrderShipmentUpdateSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        shipping_services.update_shipment(order, user=request.user, data=serializer.validated_data)
        order = self.get_queryset().get(pk=order.pk)
        return Response(self.get_serializer(order).data)
