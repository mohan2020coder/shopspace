import pytest
from django.contrib.auth import get_user_model
from django.contrib.auth.tokens import default_token_generator
from django.urls import reverse
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode

from apps.accounts.services import build_verification_token

User = get_user_model()

REGISTER_PAYLOAD = {
    "email": "new.customer@example.com",
    "password": "Str0ngPass!2026",
    "password_confirm": "Str0ngPass!2026",
    "first_name": "New",
    "last_name": "Customer",
}


@pytest.mark.django_db
def test_register_creates_unverified_customer_with_profile(api, mailoutbox):
    response = api.post(reverse("accounts:register"), REGISTER_PAYLOAD, format="json")

    assert response.status_code == 201
    body = response.json()
    assert body["user"]["role"] == "customer"
    assert body["user"]["is_email_verified"] is False
    assert body["access"] and body["refresh"]

    user = User.objects.get(email="new.customer@example.com")
    assert user.check_password("Str0ngPass!2026")
    assert user.profile is not None
    assert len(mailoutbox) == 1


@pytest.mark.django_db
def test_register_rejects_duplicate_email(api, user):
    payload = {**REGISTER_PAYLOAD, "email": user.email}
    response = api.post(reverse("accounts:register"), payload, format="json")
    assert response.status_code == 400
    assert "email" in response.json()


@pytest.mark.django_db
def test_register_rejects_password_mismatch(api):
    payload = {**REGISTER_PAYLOAD, "password_confirm": "DifferentPass!2026"}
    response = api.post(reverse("accounts:register"), payload, format="json")
    assert response.status_code == 400
    assert "password_confirm" in response.json()


@pytest.mark.django_db
def test_register_rejects_weak_password(api):
    payload = {**REGISTER_PAYLOAD, "password": "123", "password_confirm": "123"}
    response = api.post(reverse("accounts:register"), payload, format="json")
    assert response.status_code == 400
    assert "password" in response.json()


@pytest.mark.django_db
def test_login_returns_tokens_and_user(api, user, password):
    response = api.post(
        reverse("accounts:login"),
        {"email": user.email, "password": password},
        format="json",
    )
    assert response.status_code == 200
    body = response.json()
    assert body["access"] and body["refresh"]
    assert body["user"]["email"] == user.email


@pytest.mark.django_db
def test_login_is_case_insensitive(api, user, password):
    response = api.post(
        reverse("accounts:login"),
        {"email": user.email.upper(), "password": password},
        format="json",
    )
    assert response.status_code == 200


@pytest.mark.django_db
def test_login_rejects_wrong_password(api, user):
    response = api.post(
        reverse("accounts:login"),
        {"email": user.email, "password": "WrongPass!2026"},
        format="json",
    )
    assert response.status_code == 401


@pytest.mark.django_db
def test_profile_requires_authentication(api):
    response = api.get(reverse("accounts:profile"))
    assert response.status_code == 401


@pytest.mark.django_db
def test_profile_get_and_patch(api, user, password):
    login = api.post(
        reverse("accounts:login"),
        {"email": user.email, "password": password},
        format="json",
    ).json()
    api.credentials(HTTP_AUTHORIZATION=f"Bearer {login['access']}")

    get_response = api.get(reverse("accounts:profile"))
    assert get_response.status_code == 200
    assert get_response.json()["email"] == user.email

    patch_response = api.patch(
        reverse("accounts:profile"),
        {"first_name": "Updated", "phone": "9999999999"},
        format="json",
    )
    assert patch_response.status_code == 200
    body = patch_response.json()
    assert body["first_name"] == "Updated"
    assert body["profile"]["phone"] == "9999999999"


@pytest.mark.django_db
def test_verify_email_with_valid_token(api, user):
    token = build_verification_token(user)
    response = api.post(
        reverse("accounts:verify-email"), {"token": token}, format="json"
    )
    assert response.status_code == 200
    user.refresh_from_db()
    assert user.is_email_verified is True


@pytest.mark.django_db
def test_verify_email_with_invalid_token(api):
    response = api.post(
        reverse("accounts:verify-email"), {"token": "garbage"}, format="json"
    )
    assert response.status_code == 400


@pytest.mark.django_db
def test_password_reset_request_sends_email_and_confirm_works(
    api, user, mailoutbox
):
    request_response = api.post(
        reverse("accounts:password-reset"), {"email": user.email}, format="json"
    )
    assert request_response.status_code == 200
    assert len(mailoutbox) == 1

    uid = urlsafe_base64_encode(force_bytes(user.pk))
    token = default_token_generator.make_token(user)
    confirm_response = api.post(
        reverse("accounts:password-reset-confirm"),
        {
            "uid": uid,
            "token": token,
            "new_password": "EvenStr0nger!2026",
            "new_password_confirm": "EvenStr0nger!2026",
        },
        format="json",
    )
    assert confirm_response.status_code == 200
    user.refresh_from_db()
    assert user.check_password("EvenStr0nger!2026")


@pytest.mark.django_db
def test_password_reset_request_does_not_leak_unknown_email(api):
    response = api.post(
        reverse("accounts:password-reset"),
        {"email": "nobody@example.com"},
        format="json",
    )
    assert response.status_code == 200


@pytest.mark.django_db
def test_logout_blacklists_refresh_token(api, user, password):
    login = api.post(
        reverse("accounts:login"),
        {"email": user.email, "password": password},
        format="json",
    ).json()
    api.credentials(HTTP_AUTHORIZATION=f"Bearer {login['access']}")

    logout_response = api.post(
        reverse("accounts:logout"), {"refresh": login["refresh"]}, format="json"
    )
    assert logout_response.status_code == 205

    api.credentials()
    refresh_response = api.post(
        reverse("accounts:token-refresh"),
        {"refresh": login["refresh"]},
        format="json",
    )
    assert refresh_response.status_code == 401


@pytest.mark.django_db
def test_refresh_rotates_tokens(api, user, password):
    login = api.post(
        reverse("accounts:login"),
        {"email": user.email, "password": password},
        format="json",
    ).json()

    first = api.post(
        reverse("accounts:token-refresh"), {"refresh": login["refresh"]}, format="json"
    )
    assert first.status_code == 200
    assert first.json()["refresh"] != login["refresh"]

    reused = api.post(
        reverse("accounts:token-refresh"), {"refresh": login["refresh"]}, format="json"
    )
    assert reused.status_code == 401
