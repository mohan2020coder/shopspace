from django.conf import settings
from django.core.cache import cache
from django.http import HttpResponse
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsAdminRole, IsSeller
from apps.analytics import selectors
from apps.analytics.exports import SUPPORTED_FORMATS, build_export


def _days(request) -> int:
    raw = request.query_params.get("days", "30")
    try:
        days = int(raw)
    except (TypeError, ValueError):
        return 30
    return max(1, min(days, 365))


def _report_format(request) -> str | None:
    raw = (
        request.query_params.get("file_format")
        or request.query_params.get("export_format")
        or request.query_params.get("format")
        or "csv"
    ).lower()
    return raw if raw in SUPPORTED_FORMATS else None


def _export_response(request, data: dict, scope: str) -> HttpResponse:
    report_format = _report_format(request)
    if report_format is None:
        return Response(
            {"detail": "format must be one of: csv, xlsx, pdf."}, status=400
        )
    days = _days(request)
    content, content_type, extension = build_export(report_format, data, scope)
    response = HttpResponse(content, content_type=content_type)
    response["Content-Disposition"] = (
        f'attachment; filename="shopsphere-{scope}-analytics-{days}d.{extension}"'
    )
    return response


def _cached_analytics(key: str, builder):
    cached = cache.get(key)
    if cached is not None:
        return cached
    data = builder()
    cache.set(key, data, timeout=getattr(settings, "CACHE_TTL_SECONDS", 300))
    return data


class AdminAnalyticsView(APIView):
    permission_classes = [IsAuthenticated, IsAdminRole]

    def get(self, request):
        days = _days(request)
        data = _cached_analytics(
            f"analytics:admin:{days}", lambda: selectors.admin_analytics(days=days)
        )
        return Response(data)


class AdminAnalyticsExportView(APIView):
    permission_classes = [IsAuthenticated, IsAdminRole]
    # DRF treats `?format=` as renderer negotiation and 404s unknown formats like csv/xlsx/pdf.
    format_kwarg = None

    def perform_content_negotiation(self, request, force=False):
        renderers = self.get_renderers()
        return renderers[0], renderers[0].media_type

    def get(self, request):
        days = _days(request)
        data = _cached_analytics(
            f"analytics:admin:{days}", lambda: selectors.admin_analytics(days=days)
        )
        return _export_response(request, data, "admin")


class SellerAnalyticsView(APIView):
    permission_classes = [IsAuthenticated, IsSeller]

    def get(self, request):
        days = _days(request)
        data = _cached_analytics(
            f"analytics:seller:{request.user.id}:{days}",
            lambda: selectors.seller_analytics(request.user, days=days),
        )
        return Response(data)


class SellerAnalyticsExportView(APIView):
    permission_classes = [IsAuthenticated, IsSeller]
    # DRF treats `?format=` as renderer negotiation and 404s unknown formats like csv/xlsx/pdf.
    format_kwarg = None

    def perform_content_negotiation(self, request, force=False):
        renderers = self.get_renderers()
        return renderers[0], renderers[0].media_type

    def get(self, request):
        days = _days(request)
        data = _cached_analytics(
            f"analytics:seller:{request.user.id}:{days}",
            lambda: selectors.seller_analytics(request.user, days=days),
        )
        return _export_response(request, data, "seller")
