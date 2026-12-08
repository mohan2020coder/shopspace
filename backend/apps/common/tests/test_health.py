"""Smoke tests for the health endpoint.

These exercise real PostgreSQL and Redis connections, so they run against the
same Docker services used in development.
"""
import pytest
from django.urls import reverse


@pytest.mark.django_db
def test_health_returns_ok(client):
    response = client.get(reverse("common:health"))
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["services"]["database"] == "ok"
    assert body["services"]["redis"] == "ok"
