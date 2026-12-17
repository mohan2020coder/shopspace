from .models import Notification

def list_for_user(user):
    return Notification.objects.filter(user=user)

def unread_count(user):
    return Notification.objects.filter(user=user, is_read=False).count()
