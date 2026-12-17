from django.utils import timezone
from .models import Notification

def notify_user(*, user, type=Notification.Type.GENERIC, title, body='', data=None):
    if not getattr(user, 'id', None):
        return None
    return Notification.objects.create(user=user, type=type, title=title[:200], body=body or '', data=data or {})

def mark_read(notification: Notification):
    if not notification.is_read:
        notification.is_read = True
        notification.read_at = timezone.now()
        notification.save(update_fields=['is_read', 'read_at'])
    return notification

def mark_all_read(user):
    return Notification.objects.filter(user=user, is_read=False).update(is_read=True, read_at=timezone.now())
