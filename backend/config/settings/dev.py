"""Development settings. Never use these in production."""
from .base import *  # noqa: F401,F403

DEBUG = True

# In development containers the host header can be anything.
ALLOWED_HOSTS = ["*"]

# Make schema/API docs easy to reach from any local port during development.
CORS_ALLOW_ALL_ORIGINS = True
