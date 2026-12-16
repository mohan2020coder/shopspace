from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.catalog.models import Product
from apps.common.roles import user_is_admin

from . import selectors, services
from .models import Review
from .serializers import ReviewSerializer, ReviewWriteSerializer


class ProductReviewListCreateView(APIView):
    def get_permissions(self):
        if self.request.method == "GET":
            return [AllowAny()]
        return [IsAuthenticated()]

    def get(self, request, slug):
        product = get_object_or_404(Product, slug=slug)
        include_unapproved = user_is_admin(request.user)
        qs = selectors.product_reviews(product_id=product.id, include_unapproved=include_unapproved)
        return Response({
            "summary": services.product_rating_summary(product.id),
            "results": ReviewSerializer(qs, many=True).data,
        })

    def post(self, request, slug):
        product = get_object_or_404(Product, slug=slug)
        serializer = ReviewWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        review = services.create_review(product=product, user=request.user, data=serializer.validated_data)
        return Response(ReviewSerializer(review).data, status=status.HTTP_201_CREATED)


class ReviewDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request, pk):
        review = get_object_or_404(Review.objects.select_related("user"), pk=pk)
        serializer = ReviewWriteSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        review = services.update_review(review=review, user=request.user, data=serializer.validated_data)
        return Response(ReviewSerializer(review).data)

    def delete(self, request, pk):
        review = get_object_or_404(Review.objects.select_related("user"), pk=pk)
        services.delete_review(review=review, user=request.user)
        return Response(status=status.HTTP_204_NO_CONTENT)


class MyReviewsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = selectors.user_reviews(user_id=request.user.id)
        return Response(ReviewSerializer(qs, many=True).data)
