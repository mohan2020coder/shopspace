import logging
from celery import shared_task
from django.core.mail import send_mail
from django.conf import settings

logger = logging.getLogger(__name__)

@shared_task(bind=True, autoretry_for=(Exception,), retry_backoff=True, retry_kwargs={'max_retries': 3})
def send_notification_email_task(self, *, subject: str, message: str, recipient: str):
    if not recipient:
        return 'skipped:no-recipient'
    send_mail(subject=subject, message=message, from_email=settings.DEFAULT_FROM_EMAIL, recipient_list=[recipient], fail_silently=False)
    logger.info('notification email sent to=%s subject=%s', recipient, subject)
    return 'sent'
