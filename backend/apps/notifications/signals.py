from django.db.models.signals import post_save, pre_save
from django.dispatch import receiver

from apps.orders.models import Order
from apps.payments.models import Payment
from apps.returns.models import ReturnRequest
from apps.reviews.models import Review
from apps.catalog.models import Product
from apps.accounts.models import User

from .models import Notification
from .services import notify_user
from .tasks import send_notification_email_task


def _email(subject, message, user):
    email = getattr(user, 'email', '')
    if email:
        send_notification_email_task.delay(subject=subject, message=message, recipient=email)


@receiver(pre_save, sender=Order)
def _order_track_status(sender, instance: Order, **kwargs):
    if instance.pk:
        old = Order.objects.filter(pk=instance.pk).values_list('status', flat=True).first()
        instance._old_status = old
    else:
        instance._old_status = None


@receiver(post_save, sender=Order)
def _order_notifications(sender, instance: Order, created: bool, **kwargs):
    if created:
        notify_user(user=instance.user, type=Notification.Type.ORDER_PLACED, title=f'Order {instance.number} placed', body='Your order was placed successfully.', data={'order': instance.number, 'status': instance.status})
        _email(f'Order {instance.number} placed', f'Your order {instance.number} was placed successfully.', instance.user)
        for seller in {item.seller for item in instance.items.select_related('seller').all() if item.seller_id}:
            notify_user(user=seller, type=Notification.Type.ORDER_PLACED, title=f'New order {instance.number}', body='You received a new order containing your product.', data={'order': instance.number})
            _email(f'New order {instance.number}', f'You received a new order {instance.number} containing your product.', seller)
        return
    old = getattr(instance, '_old_status', None)
    if old and old != instance.status:
        notify_user(user=instance.user, type=Notification.Type.ORDER_STATUS, title=f'Order {instance.number} updated', body=f'Status changed to {instance.status}.', data={'order': instance.number, 'status': instance.status, 'old_status': old})
        _email(f'Order {instance.number} updated', f'Your order {instance.number} status changed to {instance.status}.', instance.user)


@receiver(post_save, sender=Payment)
def _payment_notifications(sender, instance: Payment, created: bool, **kwargs):
    if created:
        return
    if instance.status in {Payment.Status.PAID, Payment.Status.FAILED, Payment.Status.REFUNDED}:
        customer = instance.order.user
        notify_user(user=customer, type=Notification.Type.PAYMENT_STATUS, title=f'Payment {instance.reference} {instance.status}', body=f'Payment status is {instance.status}.', data={'payment': instance.reference, 'status': instance.status, 'order': instance.order.number})
        if instance.status == Payment.Status.PAID:
            _email(f'Payment received for {instance.order.number}', f'Payment {instance.reference} was successful.', customer)


@receiver(pre_save, sender=ReturnRequest)
def _return_track_status(sender, instance: ReturnRequest, **kwargs):
    if instance.pk:
        instance._old_status = ReturnRequest.objects.filter(pk=instance.pk).values_list('status', flat=True).first()
    else:
        instance._old_status = None


@receiver(post_save, sender=ReturnRequest)
def _return_notifications(sender, instance: ReturnRequest, created: bool, **kwargs):
    if created:
        notify_user(user=instance.user, type=Notification.Type.RETURN_STATUS, title=f'Return requested for {instance.order.number}', body='Your return request was submitted.', data={'return_id': instance.id, 'order': instance.order.number, 'status': instance.status})
        sellers = {item.seller for item in instance.order.items.select_related('seller').all() if item.seller_id}
        for seller in sellers:
            notify_user(user=seller, type=Notification.Type.RETURN_STATUS, title=f'Return requested for {instance.order.number}', body='A customer requested a return.', data={'return_id': instance.id, 'order': instance.order.number})
        return
    old = getattr(instance, '_old_status', None)
    if old and old != instance.status:
        notify_user(user=instance.user, type=Notification.Type.RETURN_STATUS, title=f'Return {instance.order.number} {instance.status}', body=f'Return status changed to {instance.status}.', data={'return_id': instance.id, 'order': instance.order.number, 'status': instance.status})


@receiver(post_save, sender=Review)
def _review_notifications(sender, instance: Review, created: bool, **kwargs):
    if not created:
        return
    product = instance.product
    seller = getattr(product, 'seller', None)
    if seller_id := getattr(seller, 'id', None):
        notify_user(user=seller, type=Notification.Type.PRODUCT_REVIEW, title=f'New review for {product.name}', body=f'Rating: {instance.rating}/5', data={'product': product.slug, 'review_id': instance.id, 'rating': instance.rating})


@receiver(pre_save, sender=Product)
def _product_track_status(sender, instance: Product, **kwargs):
    if instance.pk:
        instance._old_status = Product.objects.filter(pk=instance.pk).values_list('status', flat=True).first()
    else:
        instance._old_status = None


@receiver(post_save, sender=Product)
def _product_status_notifications(sender, instance: Product, created: bool, **kwargs):
    old = getattr(instance, '_old_status', None)
    if created and instance.status != Product.Status.PENDING:
        return
    if not created and old == instance.status:
        return
    if instance.status == Product.Status.PENDING:
        for admin in User.objects.filter(role=User.Role.ADMIN, is_active=True):
            notify_user(user=admin, type=Notification.Type.PRODUCT_STATUS, title=f'Product awaiting review: {instance.name}', body=f'Seller {instance.seller.email} submitted "{instance.name}" for approval.', data={'product': instance.slug, 'status': instance.status})
    elif instance.status in {Product.Status.ACTIVE, Product.Status.REJECTED} and created is False:
        verb = 'approved and published' if instance.status == Product.Status.ACTIVE else 'rejected'
        message = f'Your product "{instance.name}" was {verb} by admin.'
        notify_user(user=instance.seller, type=Notification.Type.PRODUCT_STATUS, title=f'Product {instance.status}: {instance.name}', body=message, data={'product': instance.slug, 'status': instance.status})
        _email(f'Product {instance.status}: {instance.name}', message, instance.seller)
