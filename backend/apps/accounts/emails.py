"""Email sending helpers.

In development the console email backend prints messages to the container logs.
Swap EMAIL_BACKEND for an SMTP backend in later environments.
"""
import logging

from django.conf import settings
from django.core.mail import send_mail

logger = logging.getLogger(__name__)


def send_email(*, subject: str, body: str, recipient: str) -> bool:
    """Send a plain-text email, logging (not raising) on failure.

    Returns True when the message was handed to the backend successfully.
    """
    try:
        send_mail(
            subject=subject,
            message=body,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[recipient],
            fail_silently=False,
        )
        return True
    except Exception:  # noqa: BLE001 - never break a request because email failed
        logger.exception("Failed to send email to %s", recipient)
        return False
