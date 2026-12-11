"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { apiErrorMessage, ordersApi, paymentsApi } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { formatMoney } from "@/lib/format";
import { formatOrderDate } from "@/lib/orders";
import type { Order, Payment } from "@/lib/types";

const paymentTone: Record<string, string> = {
  created: "bg-amber-50 text-amber-700 ring-amber-200",
  paid: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  failed: "bg-rose-50 text-rose-700 ring-rose-200",
  cancelled: "bg-slate-100 text-slate-600 ring-slate-200",
  refunded: "bg-violet-50 text-violet-700 ring-violet-200",
};

export default function OrderPaymentPage() {
  const params = useParams<{ number: string }>();
  const number = typeof params.number === "string" ? params.number : "";
  const { user, loading: authLoading } = useAuth();
  const [order, setOrder] = useState<Order | null>(null);
  const [payment, setPayment] = useState<Payment | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<"success" | "failure" | "retry" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refreshOrder = useCallback(async () => {
    if (!number) return;
    setOrder(await ordersApi.get(number));
  }, [number]);

  const load = useCallback(async () => {
    if (!number) return;
    setLoading(true);
    setError(null);
    try {
      const current = await ordersApi.get(number);
      setOrder(current);
      const payments = await paymentsApi.forOrder(number);
      const latest = payments[0] ?? null;

      if (latest) {
        setPayment(latest);
        return;
      }

      const payable =
        current.payment_status === "unpaid" &&
        (current.status === "pending" || current.status === "confirmed");
      if (!payable) return;

      setPayment(await paymentsApi.create(number));
      await refreshOrder();
    } catch (err) {
      setError(apiErrorMessage(err, "Could not prepare this payment."));
    } finally {
      setLoading(false);
    }
  }, [number, refreshOrder]);

  useEffect(() => {
    if (authLoading || !user) return;
    void load();
  }, [authLoading, user, load]);

  async function startNewPayment() {
    if (!number) return;
    setBusy("retry");
    setError(null);
    try {
      setPayment(await paymentsApi.create(number));
      await refreshOrder();
    } catch (err) {
      setError(apiErrorMessage(err, "Could not start a new payment."));
    } finally {
      setBusy(null);
    }
  }

  async function complete(outcome: "success" | "failure") {
    if (!payment) return;
    setBusy(outcome);
    setError(null);
    try {
      const result = await paymentsApi.sandbox(payment.reference, outcome);
      setPayment(result);
      await refreshOrder();
    } catch (err) {
      setError(apiErrorMessage(err, "Could not complete this payment."));
    } finally {
      setBusy(null);
    }
  }

  if (authLoading) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-12">
        <div className="h-8 w-56 animate-pulse rounded-lg bg-slate-100" />
        <div className="mt-6 h-96 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      </main>
    );
  }

  if (!user) {
    return (
      <main className="mx-auto max-w-lg px-6 py-16 text-center">
        <h1 className="text-2xl font-bold text-slate-900">
          Sign in to pay for this order
        </h1>
        <Link
          href={`/login?next=/orders/${encodeURIComponent(number)}/pay`}
          className="mt-6 inline-flex rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-dark"
        >
          Sign in
        </Link>
      </main>
    );
  }

  if (loading) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-12">
        <div className="h-8 w-56 animate-pulse rounded-lg bg-slate-100" />
        <div className="mt-6 h-96 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      </main>
    );
  }

  if (!order) {
    return (
      <main className="mx-auto max-w-lg px-6 py-16 text-center">
        <h1 className="text-2xl font-bold text-slate-900">
          Payment unavailable
        </h1>
        <p className="mt-2 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error || "This order could not be loaded."}
        </p>
        <Link
          href={`/orders/${encodeURIComponent(number)}`}
          className="mt-6 inline-flex rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          Back to order
        </Link>
      </main>
    );
  }

  const isPaid = order.payment_status === "paid";
  const canRetry =
    payment?.status === "failed" || payment?.status === "cancelled" || !payment;
  const payable =
    order.status === "pending" || order.status === "confirmed";

  return (
    <main className="mx-auto max-w-2xl px-6 py-10">
      <Link
        href={`/orders/${encodeURIComponent(order.number)}`}
        className="text-xs font-semibold text-brand hover:underline"
      >
        ← Back to order {order.number}
      </Link>

      <header className="mt-3">
        <h1 className="text-2xl font-black tracking-tight text-slate-900">
          {isPaid ? "Payment complete" : "Complete your payment"}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Order <span className="font-mono font-semibold">{order.number}</span> ·{" "}
          {order.item_count} {order.item_count === 1 ? "item" : "items"}
        </p>
      </header>

      {error && (
        <p className="mt-5 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </p>
      )}

      {isPaid ? (
        <section className="mt-6 rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-emerald-100 text-lg font-black text-emerald-700">
              ✓
            </span>
            <div>
              <h2 className="font-bold text-slate-900">
                {formatMoney(order.total, order.currency)} received
              </h2>
              <p className="text-sm text-slate-500">
                {order.paid_at
                  ? `Paid ${formatOrderDate(order.paid_at)}`
                  : "This order is paid."}
              </p>
            </div>
          </div>
          {payment && (
            <p className="mt-4 rounded-xl bg-slate-50 px-3.5 py-3 text-xs text-slate-500">
              Payment reference{" "}
              <span className="font-mono font-semibold text-slate-700">
                {payment.reference}
              </span>
            </p>
          )}
          <Link
            href={`/orders/${encodeURIComponent(order.number)}`}
            className="mt-5 inline-flex rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-dark"
          >
            View order
          </Link>
        </section>
      ) : (
        <section className="mt-6 rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-start justify-between gap-4 border-b border-slate-100 p-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Amount due
              </p>
              <p className="mt-1 text-3xl font-black text-slate-900">
                {formatMoney(order.total, order.currency)}
              </p>
            </div>
            {payment && (
              <span
                className={
                  "inline-flex rounded-full px-3 py-1 text-xs font-semibold capitalize ring-1 ring-inset " +
                  (paymentTone[payment.status] ?? paymentTone.cancelled)
                }
              >
                {payment.status}
              </span>
            )}
          </div>

          <div className="space-y-4 p-6">
            {!payable && (
              <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
                This order can no longer be paid online. Please contact support
                if you need help.
              </p>
            )}

            {payment?.status === "failed" && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
                <p className="font-semibold">
                  {payment.failure_message || "The payment was declined."}
                </p>
                <p className="mt-1 text-xs opacity-80">
                  Nothing was charged. You can try again with another payment.
                </p>
              </div>
            )}

            {payment?.status === "cancelled" && (
              <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
                This payment attempt was cancelled. Start a new one to continue.
              </p>
            )}

            {payment && (
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Reference</dt>
                  <dd className="font-mono font-semibold text-slate-700">
                    {payment.reference}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Provider</dt>
                  <dd className="font-semibold capitalize text-slate-700">
                    {payment.provider}
                  </dd>
                </div>
              </dl>
            )}

            {payment?.status === "created" && payable && (
              <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs leading-5 text-sky-800">
                <p className="font-semibold">Sandbox payment mode</p>
                <p className="mt-1">
                  This project is running a test gateway. No real money moves.
                  Choose an outcome below to exercise the same signed webhook
                  flow a live provider uses.
                </p>
              </div>
            )}

            {payment?.status === "created" && payable && (
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => void complete("success")}
                  disabled={busy !== null}
                  className="w-full rounded-xl bg-brand px-4 py-3 text-sm font-bold text-white transition hover:bg-brand-dark disabled:opacity-60"
                >
                  {busy === "success" ? "Processing…" : "Pay now"}
                </button>
                <button
                  type="button"
                  onClick={() => void complete("failure")}
                  disabled={busy !== null}
                  className="w-full rounded-xl border border-rose-200 bg-white px-4 py-2.5 text-sm font-semibold text-rose-700 transition hover:bg-rose-50 disabled:opacity-60"
                >
                  {busy === "failure" ? "Declining…" : "Simulate declined payment"}
                </button>
              </div>
            )}

            {canRetry && payable && payment?.status !== "created" && (
              <button
                type="button"
                onClick={() => void startNewPayment()}
                disabled={busy !== null}
                className="w-full rounded-xl bg-brand px-4 py-3 text-sm font-bold text-white transition hover:bg-brand-dark disabled:opacity-60"
              >
                {busy === "retry" ? "Starting…" : "Start a new payment"}
              </button>
            )}
          </div>
        </section>
      )}
    </main>
  );
}
