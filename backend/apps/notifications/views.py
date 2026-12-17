from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from django.shortcuts import get_object_or_404
from .models import Notification
from .serializers import NotificationSerializer
from . import selectors, services

class NotificationListView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def get(self, request):
        qs = selectors.list_for_user(request.user)
        return Response({
            'unread_count': selectors.unread_count(request.user),
            'results': NotificationSerializer(qs[:100], many=True).data,
        })

class NotificationReadView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def post(self, request, pk):
        n = get_object_or_404(Notification, pk=pk, user=request.user)
        services.mark_read(n)
        return Response(NotificationSerializer(n).data)

class NotificationReadAllView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def post(self, request):
        count = services.mark_all_read(request.user)
        return Response({'marked_read': count})

class NotificationUnreadCountView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def get(self, request):
        return Response({'unread_count': selectors.unread_count(request.user)})
