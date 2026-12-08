"""Utility endpoints: liveness/readiness checks used by Docker, Nginx and monitoring."""
import redis
from django.conf import settings
from django.db import connection
from django.http import HttpRequest, JsonResponse


def health(request: HttpRequest) -> JsonResponse:
    """Report whether the API and its dependencies are reachable.

    Returns HTTP 200 when everything is healthy, otherwise HTTP 503.
    Useful as a container healthcheck and as a smoke test for the stack.
    """
    services: dict[str, str] = {"api": "ok"}
    healthy = True

    try:
        connection.ensure_connection()
        services["database"] = "ok"
    except Exception as exc:  # noqa: BLE001 - report any dependency failure
        healthy = False
        services["database"] = f"error: {exc}"

    try:
        client = redis.from_url(settings.REDIS_URL, socket_connect_timeout=2)
        client.ping()
        services["redis"] = "ok"
    except Exception as exc:  # noqa: BLE001
        healthy = False
        services["redis"] = f"error: {exc}"

    payload = {"status": "ok" if healthy else "degraded", "services": services}
    return JsonResponse(payload, status=200 if healthy else 503)
