"""Production settings.

Security-related values are read from environment variables so that secrets
never live in source control. This module is hardened further in Phase 19.
"""
from .base import *  # noqa: F401,F403

DEBUG = False

# --- Security ----------------------------------------------------------
SECURE_SSL_REDIRECT = env.bool("DJANGO_SECURE_SSL_REDIRECT", default=True)  # noqa: F405
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True
SECURE_HSTS_SECONDS = env.int("DJANGO_SECURE_HSTS_SECONDS", default=31536000)  # noqa: F405
SECURE_HSTS_INCLUDE_SUBDOMAINS = True
SECURE_HSTS_PRELOAD = True
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SECURE_REFERRER_POLICY = "strict-origin-when-cross-origin"

# --- CORS in production is explicit only ---------------------------------
CORS_ALLOW_ALL_ORIGINS = False

# --- Payments -----------------------------------------------------------
PAYMENT_WEBHOOK_SECRET = env("PAYMENT_WEBHOOK_SECRET")  # noqa: F405
PAYMENT_SANDBOX_ENABLED = False
