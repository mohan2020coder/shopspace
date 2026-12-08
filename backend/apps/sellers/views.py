"""Seller API: public storefronts, onboarding and admin decisions."""
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from apps.accounts.permissions import IsAdminRole, IsSeller
from apps.common.roles import user_is_admin

from . import selectors, services
from .serializers import (
    SellerAdminUpdateSerializer,
    SellerApplySerializer,
    SellerProfileSerializer,
    SellerSelfUpdateSerializer,
)


class SellerViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    viewsets.GenericViewSet,
):
    lookup_field = "slug"

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [AllowAny()]
        if self.action == "apply":
            return [IsAuthenticated()]
        if self.action == "me":
            return [IsSeller()]
        return [IsAdminRole()]

    def get_queryset(self):
        return selectors.list_sellers(
            approved_only=not user_is_admin(self.request.user)
        )

    def get_serializer_class(self):
        if self.action == "apply":
            return SellerApplySerializer
        if self.action == "me":
            return SellerSelfUpdateSerializer
        return SellerProfileSerializer

    @action(detail=False, methods=["post"])
    def apply(self, request):
        if getattr(request.user, "role", None) == "seller":
            profile = services.ensure_profile(request.user, approved=True)
            return Response(SellerProfileSerializer(profile).data)

        serializer = SellerApplySerializer(
            data=request.data, context={"request": request}
        )
        serializer.is_valid(raise_exception=True)
        profile = serializer.save()
        return Response(
            SellerProfileSerializer(profile).data,
            status=status.HTTP_201_CREATED,
        )

    @action(detail=False, methods=["get", "patch"], url_path="me")
    def me(self, request):
        profile = services.ensure_profile(
            request.user, approved=request.user.role == "seller"
        )
        if request.method == "PATCH":
            serializer = SellerSelfUpdateSerializer(
                profile, data=request.data, partial=True
            )
            serializer.is_valid(raise_exception=True)
            profile = serializer.save()
        return Response(SellerProfileSerializer(profile).data)

    @action(detail=True, methods=["patch"], url_path="manage")
    def manage(self, request, slug=None):
        profile = self.get_object()
        serializer = SellerAdminUpdateSerializer(
            profile, data=request.data, partial=True
        )
        serializer.is_valid(raise_exception=True)
        profile = serializer.save()
        return Response(SellerProfileSerializer(profile).data)
