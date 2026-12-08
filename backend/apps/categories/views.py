"""Category API: public reads, admin-only writes."""
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from apps.accounts.permissions import IsAdminRole
from apps.common.roles import user_is_admin

from . import selectors, services
from .serializers import (
    CategorySerializer,
    CategoryTreeSerializer,
    CategoryWriteSerializer,
)


class CategoryViewSet(viewsets.ModelViewSet):
    lookup_field = "slug"

    def get_permissions(self):
        if self.action in ("list", "retrieve", "tree"):
            return [AllowAny()]
        return [IsAdminRole()]

    def get_queryset(self):
        return selectors.list_categories(
            active_only=not user_is_admin(self.request.user),
            parent_slug=self.request.query_params.get("parent"),
        )

    def get_serializer_class(self):
        if self.action in ("create", "update", "partial_update"):
            return CategoryWriteSerializer
        return CategorySerializer

    def _read(self, instance):
        return CategorySerializer(instance, context=self.get_serializer_context())

    def create(self, request, *args, **kwargs):
        serializer = CategoryWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        instance = serializer.save()
        return Response(
            self._read(instance).data, status=status.HTTP_201_CREATED
        )

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop("partial", False)
        instance = self.get_object()
        serializer = CategoryWriteSerializer(
            instance, data=request.data, partial=partial
        )
        serializer.is_valid(raise_exception=True)
        instance = serializer.save()
        return Response(self._read(instance).data)

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        services.delete_category(instance)
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=False, methods=["get"])
    def tree(self, request):
        data = selectors.category_tree(
            active_only=not user_is_admin(request.user)
        )
        return Response(CategoryTreeSerializer(data, many=True).data)
