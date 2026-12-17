from django.contrib.auth import get_user_model
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsAdminRole, IsSeller

from . import selectors, services
from .models import CommissionRecord, Settlement
from .serializers import (
    CommissionRecordSerializer,
    SettlementCreateSerializer,
    SettlementPaySerializer,
    SettlementSerializer,
)

User = get_user_model()


class SellerCommissionViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    permission_classes = [IsSeller]
    serializer_class = CommissionRecordSerializer

    def get_queryset(self):
        return selectors.seller_commissions(self.request.user)


class AdminCommissionViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    permission_classes = [IsAdminRole]
    serializer_class = CommissionRecordSerializer
    queryset = selectors.admin_commissions()


class SellerSettlementViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    permission_classes = [IsSeller]
    serializer_class = SettlementSerializer

    def get_queryset(self):
        return selectors.seller_settlements(self.request.user)


class AdminSettlementViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    permission_classes = [IsAdminRole]
    serializer_class = SettlementSerializer
    queryset = selectors.admin_settlements()

    def create(self, request):
        ser = SettlementCreateSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        seller_id = ser.validated_data.get('seller_id')
        if not seller_id:
            return Response({'detail': 'seller_id is required.'}, status=status.HTTP_400_BAD_REQUEST)
        seller = User.objects.filter(pk=seller_id).first()
        if seller is None:
            return Response({'detail': 'Seller not found.'}, status=status.HTTP_404_NOT_FOUND)
        settlement = services.create_settlement_for_seller(seller=seller, actor=request.user)
        return Response(SettlementSerializer(settlement).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['post'])
    def pay(self, request, pk=None):
        settlement = self.get_object()
        ser = SettlementPaySerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        settlement = services.mark_settlement_paid(settlement, actor=request.user, note=ser.validated_data.get('note',''))
        return Response(SettlementSerializer(settlement).data)


class SellerCommissionSummaryView(APIView):
    permission_classes = [IsSeller]

    def get(self, request):
        return Response(selectors.commission_summary(selectors.seller_commissions(request.user)))


class AdminCommissionSummaryView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        return Response(selectors.admin_commission_summary())
