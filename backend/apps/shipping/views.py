from __future__ import annotations

from django.utils.dateparse import parse_date
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from apps.accounts.permissions import IsAdminRole

from .models import ShippingMethod
from .serializers import ShippingMethodSerializer


class ShippingMethodViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [AllowAny]
    serializer_class = ShippingMethodSerializer
    lookup_field = "code"

    def get_queryset(self):
        qs = ShippingMethod.objects.filter(is_active=True)
        currency = (self.request.query_params.get("currency") or "").strip().upper()
        if currency:
            qs = qs.filter(currency__iexact=currency)
        return qs.order_by("ordering", "rate", "id")

    @action(detail=False, methods=["get"], url_path="quote")
    def quote(self, request):
        currency = (request.query_params.get("currency") or "INR").strip().upper()
        subtotal = request.query_params.get("subtotal") or "0"
        code = (request.query_params.get("code") or "").strip()
        try:
            from decimal import Decimal
            from apps.promotions.pricing import money
            subtotal_value = money(Decimal(subtotal))
        except Exception:
            subtotal_value = money(0)
        qs = ShippingMethod.objects.filter(is_active=True, currency__iexact=currency).order_by("ordering", "rate", "id")
        selected = None
        if code:
            selected = qs.filter(code=code).first()
            if selected is None:
                return Response({"detail": "Shipping method is not available for this currency."}, status=400)
        else:
            selected = qs.first()
        methods = []
        for m in qs:
            methods.append({
                **ShippingMethodSerializer(m).data,
                "shipping_total": format(m.rate_for(subtotal_value), ".2f"),
                "selected": selected.pk == m.pk if selected else False,
            })
        return Response({
            "currency": currency,
            "subtotal": format(subtotal_value, ".2f"),
            "selected_code": selected.code if selected else "",
            "shipping_total": format(selected.rate_for(subtotal_value), ".2f") if selected else "0.00",
            "methods": methods,
        })


class AdminShippingMethodViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAdminRole]
    serializer_class = ShippingMethodSerializer
    queryset = ShippingMethod.objects.all().order_by("ordering", "rate", "id")
    lookup_field = "code"
