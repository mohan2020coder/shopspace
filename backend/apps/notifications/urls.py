from django.urls import path
from .views import NotificationListView, NotificationReadAllView, NotificationReadView, NotificationUnreadCountView

app_name = 'notifications'
urlpatterns = [
    path('notifications/', NotificationListView.as_view(), name='list'),
    path('notifications/unread-count/', NotificationUnreadCountView.as_view(), name='unread-count'),
    path('notifications/read-all/', NotificationReadAllView.as_view(), name='read-all'),
    path('notifications/<int:pk>/read/', NotificationReadView.as_view(), name='read'),
]
