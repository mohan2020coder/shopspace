"""Product API: public browsing plus admin and seller management.

Admins can manage every product. Approved sellers can manage only the products
they own, and only after their store has been approved.
"""
from django.db.models import Q
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from apps.common.pagination import DefaultPagination
from apps.common.roles import user_is_admin
from apps.sellers.permissions import IsAdminOrApprovedSeller

from . import selectors, services
from .models import Product
from .serializers import (
    ProductDetailSerializer,
    ProductListSerializer,
    ProductWriteSerializer,
)


class ProductViewSet(viewsets.ModelViewSet):
    lookup_field = "slug"
    pagination_class = DefaultPagination

    def get_permissions(self):
        if self.action in ("list", "retrieve", "suggestions"):
            return [AllowAny()]
        return [IsAdminOrApprovedSeller()]

    def _is_seller(self) -> bool:
        user = self.request.user
        return bool(
            getattr(user, "is_authenticated", False)
            and getattr(user, "role", None) == "seller"
        )

    def get_queryset(self):
        user = self.request.user
        params = self.request.query_params

        if user_is_admin(user):
            queryset = selectors.product_queryset(include_all=True)
            return selectors.filter_products(
                queryset, params, allow_status=True
            )

        if self._is_seller():
            mine = (params.get("mine") or "").lower() in ("1", "true", "yes")
            if mine:
                queryset = selectors.product_queryset(include_all=True).filter(
                    seller=user
                )
                return selectors.filter_products(
                    queryset, params, allow_status=True
                )
            # Sellers see their own drafts plus everyone's active products.
            queryset = selectors.product_queryset(include_all=True).filter(
                Q(seller=user) | Q(status=Product.Status.ACTIVE)
            )
            return selectors.filter_products(queryset, params)

        return selectors.filter_products(selectors.product_queryset(), params)

    def get_serializer_class(self):
        if self.action == "list":
            return ProductListSerializer
        if self.action in ("create", "update", "partial_update"):
            return ProductWriteSerializer
        return ProductDetailSerializer

    def _detail(self, instance):
        fresh = selectors.product_queryset(include_all=True).get(pk=instance.pk)
        return ProductDetailSerializer(
            fresh, context=self.get_serializer_context()
        )

    def _enforce_ownership(self, instance) -> None:
        user = self.request.user
        if user_is_admin(user):
            return
        if instance.seller_id != user.pk:
            raise PermissionDenied("You can only manage your own products.")

    def create(self, request, *args, **kwargs):
        serializer = ProductWriteSerializer(
            data=request.data, context=self.get_serializer_context()
        )
        serializer.is_valid(raise_exception=True)
        product = serializer.save()
        return Response(
            self._detail(product).data, status=status.HTTP_201_CREATED
        )

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop("partial", False)
        instance = self.get_object()
        self._enforce_ownership(instance)
        serializer = ProductWriteSerializer(
            instance,
            data=request.data,
            partial=partial,
            context=self.get_serializer_context(),
        )
        serializer.is_valid(raise_exception=True)
        product = serializer.save()
        return Response(self._detail(product).data)

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        self._enforce_ownership(instance)
        services.delete_product(instance)
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=False, methods=["get"], url_path="suggestions", permission_classes=[AllowAny])
    def suggestions(self, request):
        q = (request.query_params.get("q") or "").strip()
        limit = request.query_params.get("limit") or "8"
        try:
            limit_n = max(1, min(int(limit), 10))
        except ValueError:
            limit_n = 8
        if len(q) < 2:
            return Response({"query": q, "products": [], "categories": [], "brands": []})

        base = selectors.filter_products(selectors.product_queryset(), request.query_params)
        # filter_products may return relevance-ordered queryset when q present
        products = list(base[:limit_n])
        from apps.promotions.pricing import active_promotions, product_pricing
        promos = active_promotions()
        product_payload = []
        for p in products:
            pricing = product_pricing(p, promos)
            images = list(p.images.all())
            product_payload.append({
                "name": p.name,
                "slug": p.slug,
                "price": str(pricing["effective_price"]),
                "currency": p.currency,
                "image": (images[0].image_url if images else None),
                "category": p.category.name,
                "brand": p.brand.name if p.brand else None,
            })

        from apps.categories.models import Category
        from apps.brands.models import Brand
        categories = list(Category.objects.filter(is_active=True, name__icontains=q).order_by("name").values("name","slug")[:5])
        brands = list(Brand.objects.filter(is_active=True, name__icontains=q).order_by("name").values("name","slug")[:5])
        return Response({"query": q, "products": product_payload, "categories": categories, "brands": brands})
