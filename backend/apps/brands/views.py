"""Brand API: public reads, admin-only writes."""
from rest_framework import status, viewsets
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from apps.accounts.permissions import IsAdminRole
from apps.common.roles import user_is_admin

from . import selectors, services
from .serializers import BrandSerializer, BrandWriteSerializer


class BrandViewSet(viewsets.ModelViewSet):
    lookup_field = "slug"

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [AllowAny()]
        return [IsAdminRole()]

    def get_queryset(self):
        return selectors.list_brands(
            active_only=not user_is_admin(self.request.user)
        )

    def get_serializer_class(self):
        if self.action in ("create", "update", "partial_update"):
            return BrandWriteSerializer
        return BrandSerializer

    def create(self, request, *args, **kwargs):
        serializer = BrandWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        instance = serializer.save()
        return Response(
            BrandSerializer(instance).data, status=status.HTTP_201_CREATED
        )

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop("partial", False)
        instance = self.get_object()
        serializer = BrandWriteSerializer(
            instance, data=request.data, partial=partial
        )
        serializer.is_valid(raise_exception=True)
        instance = serializer.save()
        return Response(BrandSerializer(instance).data)

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        services.delete_brand(instance)
        return Response(status=status.HTTP_204_NO_CONTENT)
