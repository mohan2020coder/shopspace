from django.conf import settings
from django.db import models

class Notification(models.Model):
    class Type(models.TextChoices):
        ORDER_PLACED = 'order_placed', 'Order placed'
        ORDER_STATUS = 'order_status', 'Order status'
        PAYMENT_STATUS = 'payment_status', 'Payment status'
        RETURN_STATUS = 'return_status', 'Return status'
        PRODUCT_REVIEW = 'product_review', 'Product review'
        PRODUCT_STATUS = 'product_status', 'Product status'
        GENERIC = 'generic', 'Generic'

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='notifications')
    type = models.CharField(max_length=40, choices=Type.choices, default=Type.GENERIC)
    title = models.CharField(max_length=200)
    body = models.TextField(blank=True)
    data = models.JSONField(default=dict, blank=True)
    is_read = models.BooleanField(default=False)
    read_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at', '-id']
        indexes = [models.Index(fields=['user', 'is_read', '-created_at'], name='notif_user_read_idx')]

    def __str__(self):
        return f'{self.user_id}:{self.type}:{self.title}'
