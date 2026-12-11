"""Payment provider adapters.

The development adapter is a signed sandbox gateway. It exercises the same
server-side verification and webhook idempotency path that a hosted provider
uses, without sending real card data anywhere.
"""
from __future__ import annotations

import hashlib
import hmac
import json
import uuid
from dataclasses import dataclass
from decimal import Decimal, InvalidOperation

from django.conf import settings


class PaymentProviderError(Exception):
    """Base error for provider configuration and payload failures."""


class InvalidSignature(PaymentProviderError):
    """Raised when a webhook signature does not match the raw body."""


class UnsupportedProvider(PaymentProviderError):
    """Raised when the configured provider is not implemented."""


@dataclass(frozen=True)
class PaymentIntent:
    provider_order_id: str
    checkout: dict


@dataclass(frozen=True)
class ProviderEvent:
    event_id: str
    event_type: str
    provider_order_id: str
    provider_payment_id: str
    amount: Decimal
    currency: str
    method: str
    failure_code: str
    failure_message: str
    outcome: str
    payload: dict


class SandboxProvider:
    name = "sandbox"

    def create_intent(self, payment) -> PaymentIntent:
        provider_order_id = f"sbx_order_{payment.reference}"
        return PaymentIntent(
            provider_order_id=provider_order_id,
            checkout={
                "provider": self.name,
                "reference": payment.reference,
                "mode": "sandbox",
            },
        )

    def sign(self, body: bytes) -> str:
        secret = settings.PAYMENT_WEBHOOK_SECRET.encode("utf-8")
        return hmac.new(secret, body, hashlib.sha256).hexdigest()

    def verify(self, body: bytes, signature: str) -> None:
        expected = self.sign(body)
        if not signature or not hmac.compare_digest(expected, signature):
            raise InvalidSignature("Invalid payment webhook signature.")

    def build_event(self, payment, outcome: str) -> bytes:
        success = outcome == "success"
        event_type = "payment.captured" if success else "payment.failed"
        provider_payment_id = f"sbx_pay_{uuid.uuid4().hex[:16]}"
        payload = {
            "id": f"evt_{uuid.uuid4().hex[:20]}",
            "type": event_type,
            "data": {
                "payment": {
                    "id": provider_payment_id,
                    "order_id": payment.provider_order_id,
                    "amount": f"{payment.amount:.2f}",
                    "currency": payment.currency,
                    "status": "captured" if success else "failed",
                    "method": "card",
                    "error_code": "" if success else "card_declined",
                    "error_description": (
                        "" if success else "The sandbox card was declined."
                    ),
                }
            },
        }
        return json.dumps(
            payload,
            separators=(",", ":"),
            sort_keys=True,
        ).encode("utf-8")

    def parse_webhook(self, body: bytes) -> ProviderEvent:
        try:
            payload = json.loads(body.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError) as exc:
            raise PaymentProviderError("Malformed payment webhook body.") from exc

        if not isinstance(payload, dict):
            raise PaymentProviderError("Malformed payment webhook body.")

        event_id = str(payload.get("id") or "").strip()
        event_type = str(payload.get("type") or "").strip()
        data = payload.get("data")
        payment = data.get("payment") if isinstance(data, dict) else None
        if not event_id or not isinstance(payment, dict):
            raise PaymentProviderError("Malformed payment webhook body.")

        order_id = str(payment.get("order_id") or "").strip()
        provider_payment_id = str(payment.get("id") or "").strip()
        currency = str(payment.get("currency") or "").strip().upper()
        try:
            amount = Decimal(str(payment.get("amount")))
        except (InvalidOperation, TypeError, ValueError) as exc:
            raise PaymentProviderError("Malformed payment amount.") from exc

        if not order_id or not provider_payment_id or not currency:
            raise PaymentProviderError("Malformed payment webhook body.")
        if amount < 0:
            raise PaymentProviderError("Malformed payment amount.")

        status = str(payment.get("status") or "").lower()
        if event_type == "payment.captured" or status in {"captured", "paid"}:
            outcome = "paid"
        elif event_type == "payment.failed" or status == "failed":
            outcome = "failed"
        else:
            outcome = "ignored"

        return ProviderEvent(
            event_id=event_id,
            event_type=event_type,
            provider_order_id=order_id,
            provider_payment_id=provider_payment_id,
            amount=amount,
            currency=currency,
            method=str(payment.get("method") or "")[:32],
            failure_code=str(payment.get("error_code") or "")[:64],
            failure_message=str(payment.get("error_description") or "")[:255],
            outcome=outcome,
            payload=payload,
        )


PROVIDERS = {
    SandboxProvider.name: SandboxProvider,
}


def get_provider(name: str | None = None):
    provider_name = (name or settings.PAYMENT_PROVIDER or "").strip().lower()
    provider_class = PROVIDERS.get(provider_name)
    if provider_class is None:
        raise UnsupportedProvider(
            f"Payment provider '{provider_name}' is not configured."
        )
    return provider_class()
