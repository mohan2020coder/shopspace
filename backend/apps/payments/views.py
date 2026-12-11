"""Customer payment, admin reporting and provider webhook endpoints."""
from __future__ import annotations

from django.conf import settings
from django.shortcuts import get_object_or_404
from rest_framework import status, viewsets
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsAdminRole
from apps.common.pagination import DefaultPagination
from apps.orders.models import Order

from . import selectors, services
from .providers import (
    InvalidSignature,
    PaymentProviderError,
    UnsupportedProvider,
)
from .serializers import (
    AdminPaymentSerializer,
    PaymentSerializer,
    SandboxPaymentSerializer,
)


class OrderPaymentView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, order_number):
        order = get_object_or_404(
            Order,
            number=order_number,
            user=request.user,
        )
        payments = selectors.customer_payments(request.user).filter(
            order=order
        )
        return Response(PaymentSerializer(payments, many=True).data)

    def post(self, request, order_number):
        order = get_object_or_404(
            Order,
            number=order_number,
            user=request.user,
        )
        payment = services.create_payment(order)
        return Response(
            PaymentSerializer(payment).data,
            status=status.HTTP_201_CREATED,
        )


class PaymentDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, reference):
        payment = get_object_or_404(
            selectors.customer_payments(request.user),
            reference=reference,
        )
        return Response(PaymentSerializer(payment).data)


class SandboxPaymentView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, reference):
        if not settings.PAYMENT_SANDBOX_ENABLED:
            raise PermissionDenied("Sandbox payments are disabled.")
        payment = get_object_or_404(
            selectors.customer_payments(request.user),
            reference=reference,
        )
        serializer = SandboxPaymentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        payment = services.simulate_payment(
            payment,
            serializer.validated_data["outcome"],
        )
        return Response(PaymentSerializer(payment).data)


class PaymentWebhookView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request, provider):
        header = getattr(
            settings,
            "PAYMENT_WEBHOOK_HEADER",
            "X-Payment-Signature",
        )
        signature = request.headers.get(header, "")
        if not signature:
            return Response(
                {"detail": "Missing payment webhook signature."},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        try:
            event, processed = services.process_webhook(
                provider,
                request.body,
                signature,
            )
        except InvalidSignature as exc:
            return Response(
                {"detail": str(exc)},
                status=status.HTTP_401_UNAUTHORIZED,
            )
        except UnsupportedProvider as exc:
            return Response(
                {"detail": str(exc)},
                status=status.HTTP_404_NOT_FOUND,
            )
        except PaymentProviderError as exc:
            return Response(
                {"detail": str(exc)},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(
            {
                "status": "processed" if processed else "ignored",
                "event": event.event_id,
            }
        )


class AdminPaymentViewSet(viewsets.GenericViewSet):
    permission_classes = [IsAdminRole]
    pagination_class = DefaultPagination
    serializer_class = AdminPaymentSerializer
    lookup_field = "reference"

    def get_queryset(self):
        return selectors.filter_payments(
            selectors.payment_queryset(),
            self.request.query_params,
        )

    def list(self, request):
        page = self.paginate_queryset(self.get_queryset())
        serializer = self.get_serializer(page, many=True)
        return self.get_paginated_response(serializer.data)

    def retrieve(self, request, reference=None):
        return Response(self.get_serializer(self.get_object()).data)
