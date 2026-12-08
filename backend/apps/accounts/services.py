"""Business logic for authentication and profile management.

Views stay thin; these functions own the rules and transactions. Domain
errors are raised as DRF ``ValidationError`` so the API returns clean 400s.
"""
from __future__ import annotations

from urllib.parse import quote

from django.conf import settings
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator
from django.core import signing
from django.db import transaction
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from rest_framework.exceptions import ValidationError
from rest_framework_simplejwt.tokens import RefreshToken

from .emails import send_email
from .models import Profile, User

EMAIL_VERIFY_SALT = "accounts.email-verification"
EMAIL_VERIFY_MAX_AGE = 60 * 60 * 24 * 3  # 3 days


# --- Tokens -------------------------------------------------------------

def tokens_for_user(user: User) -> dict[str, str]:
    """Issue an access/refresh pair carrying role and email claims."""
    refresh = RefreshToken.for_user(user)
    refresh["role"] = user.role
    refresh["email"] = user.email
    return {"access": str(refresh.access_token), "refresh": str(refresh)}


# --- Registration -------------------------------------------------------

@transaction.atomic
def register_customer(
    *,
    email: str,
    password: str,
    first_name: str = "",
    last_name: str = "",
) -> User:
    """Create a customer account (unverified) and send a verification email."""
    email = (email or "").strip().lower()
    if User.objects.filter(email__iexact=email).exists():
        raise ValidationError({"email": "A user with this email already exists."})

    try:
        validate_password(password)
    except Exception as exc:  # noqa: BLE001 - Django raises ValidationError
        raise ValidationError({"password": list(exc.messages)}) from exc

    user = User.objects.create_user(
        email=email,
        password=password,
        first_name=first_name.strip(),
        last_name=last_name.strip(),
        role=User.Role.CUSTOMER,
    )
    send_verification_email(user)
    return user


# --- Email verification -------------------------------------------------

def build_verification_token(user: User) -> str:
    return signing.dumps({"uid": user.pk}, salt=EMAIL_VERIFY_SALT)


def send_verification_email(user: User) -> None:
    token = build_verification_token(user)
    link = f"{settings.FRONTEND_URL}/verify-email?token={quote(token)}"
    body = (
        f"Hi {user.first_name or user.email},\n\n"
        "Welcome to ShopSphere. Please verify your email address:\n\n"
        f"{link}\n\n"
        "This link expires in 3 days. If you did not register, ignore this email.\n"
    )
    send_email(
        subject="Verify your ShopSphere email",
        body=body,
        recipient=user.email,
    )


def verify_email(token: str) -> User:
    try:
        payload = signing.loads(
            token, salt=EMAIL_VERIFY_SALT, max_age=EMAIL_VERIFY_MAX_AGE
        )
    except signing.SignatureExpired as exc:
        raise ValidationError({"token": "This verification link has expired."}) from exc
    except signing.BadSignature as exc:
        raise ValidationError({"token": "Invalid verification token."}) from exc

    user = User.objects.filter(pk=payload.get("uid")).first()
    if not user:
        raise ValidationError({"token": "Invalid verification token."})

    if not user.is_email_verified:
        user.is_email_verified = True
        user.save(update_fields=["is_email_verified"])
    return user


# --- Password reset -----------------------------------------------------

def request_password_reset(email: str) -> None:
    """Email a reset link if the account exists (never reveals existence)."""
    user = User.objects.filter(
        email__iexact=(email or "").strip().lower(), is_active=True
    ).first()
    if not user:
        return

    uid = urlsafe_base64_encode(force_bytes(user.pk))
    token = default_token_generator.make_token(user)
    link = (
        f"{settings.FRONTEND_URL}/reset-password"
        f"?uid={uid}&token={quote(token)}"
    )
    body = (
        f"Hi {user.first_name or user.email},\n\n"
        "Use the link below to reset your ShopSphere password:\n\n"
        f"{link}\n\n"
        "If you did not request this, you can ignore this email.\n"
    )
    send_email(
        subject="Reset your ShopSphere password",
        body=body,
        recipient=user.email,
    )


def confirm_password_reset(*, uidb64: str, token: str, new_password: str) -> User:
    try:
        uid = force_str(urlsafe_base64_decode(uidb64))
    except (TypeError, ValueError, OverflowError) as exc:
        raise ValidationError({"uid": "Invalid reset link."}) from exc

    user = User.objects.filter(pk=uid, is_active=True).first()
    if not user or not default_token_generator.check_token(user, token):
        raise ValidationError({"token": "Invalid or expired reset token."})

    try:
        validate_password(new_password, user)
    except Exception as exc:  # noqa: BLE001
        raise ValidationError({"new_password": list(exc.messages)}) from exc

    user.set_password(new_password)
    user.save(update_fields=["password"])
    return user


# --- Profile ------------------------------------------------------------

@transaction.atomic
def update_profile(user: User, data: dict) -> User:
    """Update user and profile fields from a validated payload."""
    user_fields = [f for f in ("first_name", "last_name") if f in data]
    for field in user_fields:
        setattr(user, field, data[field])
    if user_fields:
        user.save(update_fields=user_fields)

    profile, _ = Profile.objects.get_or_create(user=user)
    profile_fields = [f for f in ("full_name", "phone", "avatar_url") if f in data]
    for field in profile_fields:
        setattr(profile, field, data[field])
    if profile_fields:
        profile.save(update_fields=profile_fields)

    return user
