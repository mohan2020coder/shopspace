from django.shortcuts import get_object_or_404
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.accounts.permissions import IsAdminRole
from apps.common.pagination import DefaultPagination
from apps.orders.models import Order
from apps.sellers.permissions import IsApprovedSeller
from apps.orders.selectors import seller_order_queryset, seller_can_manage

from . import selectors, services
from .serializers import CreateReturnRequestSerializer, ReturnRequestSerializer, ReturnStatusSerializer


class CustomerReturnViewSet(viewsets.GenericViewSet):
    permission_classes = [IsAuthenticated]
    pagination_class = DefaultPagination
    serializer_class = ReturnRequestSerializer

    def get_queryset(self):
        return selectors.filter_returns(selectors.customer_returns(self.request.user), self.request.query_params)

    def list(self, request):
        page = self.paginate_queryset(self.get_queryset())
        return self.get_paginated_response(self.get_serializer(page, many=True).data)

    def retrieve(self, request, pk=None):
        obj = get_object_or_404(self.get_queryset(), pk=pk)
        return Response(self.get_serializer(obj).data)

    def create(self, request):
        serializer = CreateReturnRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        order_number = request.data.get("order_number")
        order = get_object_or_404(Order, number=order_number, user=request.user)
        rr = services.create_return_request(order=order, user=request.user, data=serializer.validated_data)
        return Response(ReturnRequestSerializer(rr).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        rr = get_object_or_404(self.get_queryset(), pk=pk)
        rr = services.update_return_request(return_request=rr, actor=request.user, data={"status": "cancelled"})
        return Response(ReturnRequestSerializer(rr).data)


class AdminReturnViewSet(viewsets.GenericViewSet):
    permission_classes = [IsAdminRole]
    pagination_class = DefaultPagination
    serializer_class = ReturnRequestSerializer

    def get_queryset(self):
        return selectors.filter_returns(selectors.admin_returns(), self.request.query_params)

    def list(self, request):
        page = self.paginate_queryset(self.get_queryset())
        return self.get_paginated_response(self.get_serializer(page, many=True).data)

    def retrieve(self, request, pk=None):
        obj = get_object_or_404(self.get_queryset(), pk=pk)
        return Response(self.get_serializer(obj).data)

    @action(detail=True, methods=["post"])
    def status(self, request, pk=None):
        rr = get_object_or_404(self.get_queryset(), pk=pk)
        serializer = ReturnStatusSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        rr = services.update_return_request(return_request=rr, actor=request.user, data=serializer.validated_data)
        return Response(ReturnRequestSerializer(rr).data)


class SellerReturnViewSet(viewsets.GenericViewSet):
    permission_classes = [IsApprovedSeller]
    pagination_class = DefaultPagination
    serializer_class = ReturnRequestSerializer

    def get_queryset(self):
        seller_orders = seller_order_queryset(self.request.user)
        qs = selectors.admin_returns().filter(order__in=seller_orders)
        # only orders seller can manage (not mixed); keep conservative
        manageable = [o.id for o in seller_orders if seller_can_manage(o, self.request.user)]
        return selectors.filter_returns(qs.filter(order_id__in=manageable), self.request.query_params)

    def list(self, request):
        page = self.paginate_queryset(self.get_queryset())
        return self.get_paginated_response(self.get_serializer(page, many=True).data)

    def retrieve(self, request, pk=None):
        obj = get_object_or_404(self.get_queryset(), pk=pk)
        return Response(self.get_serializer(obj).data)

    @action(detail=True, methods=["post"])
    def status(self, request, pk=None):
        rr = get_object_or_404(self.get_queryset(), pk=pk)
        serializer = ReturnStatusSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        rr = services.update_return_request(return_request=rr, actor=request.user, data=serializer.validated_data)
        return Response(ReturnRequestSerializer(rr).data)
