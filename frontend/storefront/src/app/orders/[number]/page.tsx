"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { apiErrorMessage, ordersApi } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { formatMoney, initials } from "@/lib/format";
import {
  canCustomerCancel,
  formatOrderDate,
  orderStatusTone,
  paymentStatusLabel,
  paymentStatusTone,
} from "@/lib/orders";
import type { Order } from "@/lib/types";

export default function OrderDetailPage() {
  const params = useParams<{ number: string }>();
  const number = typeof params.number === "string" ? params.number : "";
  const { user, loading: authLoading } = useAuth();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const load = useCallback(async () => {
    if (!number) return;
    setLoading(true);
    setError(null);
    try {
      setOrder(await ordersApi.get(number));
    } catch (err) {
      setError(apiErrorMessage(err, "Could not load this order."));
    } finally {
      setLoading(false);
    }
  }, [number]);

  useEffect(() => {
    if (authLoading || !user) return;
    void load();
  }, [authLoading, user, load]);

  async function cancelOrder() {
    if (!order) return;
    const reason = window.prompt(
      "Tell us why you are cancelling this order (optional):",
      "",
    );
    if (reason === null) return;
    setCancelling(true);
    setError(null);
    try {
      setOrder(await ordersApi.cancel(order.number, reason.trim()));
    } catch (err) {
      setError(apiErrorMessage(err, "Could not cancel this order."));
    } finally {
      setCancelling(false);
    }
  }

  if (authLoading) {
    return (
      <main className="mx-auto max-w-5xl px-6 py-12">
        <div className="h-8 w-56 animate-pulse rounded-lg bg-slate-100" />
        <div className="mt-6 h-96 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      </main>
    );
  }

  if (!user) {
    return (
      <main className="mx-auto max-w-lg px-6 py-16 text-center">
        <h1 className="text-2xl font-bold text-slate-900">
          Sign in to view this order
        </h1>
        <Link
          href={`/login?next=/orders/${encodeURIComponent(number)}`}
          className="mt-6 inline-flex rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-dark"
        >
          Sign in
        </Link>
      </main>
    );
  }

  if (loading && !order) {
    return (
      <main className="mx-auto max-w-5xl px-6 py-12">
        <div className="h-8 w-56 animate-pulse rounded-lg bg-slate-100" />
        <div className="mt-6 h-96 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      </main>
    );
  }

  if (error && !order) {
    return (
      <main className="mx-auto max-w-lg px-6 py-16 text-center">
        <h1 className="text-2xl font-bold text-slate-900">
          Order unavailable
        </h1>
        <p className="mt-2 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </p>
        <Link
          href="/orders"
          className="mt-6 inline-flex rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          Back to orders
        </Link>
      </main>
    );
  }

  if (!order) return null;

  const canCancel = canCustomerCancel(order.status, order.payment_status);
  const canPay =
    order.payment_status !== "paid" &&
    (order.status === "pending" || order.status === "confirmed");

  const addressLines = [
    order.shipping_address1,
    order.shipping_address2,
    `${order.shipping_city}, ${order.shipping_state} ${order.shipping_postal_code}`,
    order.shipping_country,
  ].filter(Boolean);

  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link
            href="/orders"
            className="text-xs font-semibold text-brand hover:underline"
          >
            ← All orders
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="font-mono text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">
              {order.number}
            </h1>
            <span
              className={
                "inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold capitalize ring-1 ring-inset " +
                orderStatusTone[order.status]
              }
            >
              {order.status}
            </span>
            <span
              className={
                "inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset " +
                paymentStatusTone[order.payment_status]
              }
            >
              Payment: {paymentStatusLabel(order.payment_status)}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Placed {formatOrderDate(order.placed_at)} · Last updated{" "}
            {formatOrderDate(order.updated_at)}
          </p>
        </div>
        {canCancel && (
          <button
            type="button"
            onClick={() => void cancelOrder()}
            disabled={cancelling}
            className="rounded-xl border border-rose-200 bg-white px-4 py-2.5 text-sm font-semibold text-rose-700 transition hover:bg-rose-50 disabled:opacity-60"
          >
            {cancelling ? "Cancelling…" : "Cancel order"}
          </button>
        )}
      </div>

      {error && (
        <p className="mt-5 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </p>
      )}

      {order.status === "cancelled" && (
        <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <p className="font-semibold">This order was cancelled.</p>
          {order.cancellation_reason && (
            <p className="mt-1 opacity-90">{order.cancellation_reason}</p>
          )}
          {order.cancelled_at && (
            <p className="mt-1 text-xs opacity-75">
              {formatOrderDate(order.cancelled_at)}
            </p>
          )}
        </div>
      )}

      {canPay && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <p>
            {order.payment_status === "pending"
              ? "Complete your payment to confirm this order."
              : "This order is awaiting payment."}
          </p>
          <Link
            href={`/orders/${encodeURIComponent(order.number)}/pay`}
            className="rounded-lg bg-amber-900 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-amber-950"
          >
            {order.payment_status === "pending" ? "Continue payment" : "Pay now"}
          </Link>
        </div>
      )}

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-4">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-bold tracking-tight text-slate-900">
              Items
            </h2>
            <ul className="mt-4 divide-y divide-slate-100">
              {order.items.map((item) => (
                <li key={item.id} className="flex gap-4 py-4 first:pt-0 last:pb-0">
                  <span className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-xl bg-slate-100">
                    {item.image_url ? (
                      <img
                        src={item.image_url}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="text-sm font-black text-slate-300">
                        {initials(item.product_name)}
                      </span>
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <Link
                      href={`/products/${item.product_slug}`}
                      className="line-clamp-2 font-semibold text-slate-900 hover:underline"
                    >
                      {item.product_name}
                    </Link>
                    <span className="mt-0.5 block text-xs text-slate-500">
                      {item.sku ? `${item.sku} · ` : ""}
                      Sold by {item.seller_name || "Seller"}
                    </span>
                    {item.promotion_name && (
                      <span className="mt-2 inline-flex rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
                        {item.promotion_name}
                      </span>
                    )}
                    <span className="mt-1 block text-xs text-slate-500">
                      Qty {item.quantity} ×{" "}
                      {formatMoney(item.unit_price, item.currency)}
                      {Number(item.discount_amount) > 0 && (
                        <span className="ml-1 text-slate-400 line-through">
                          {formatMoney(item.base_unit_price, item.currency)}
                        </span>
                      )}
                    </span>
                  </span>
                  <span className="text-right">
                    <span className="block font-bold text-slate-900">
                      {formatMoney(item.line_total, item.currency)}
                    </span>
                    {Number(item.discount_amount) > 0 && (
                      <span className="mt-0.5 block text-xs font-semibold text-emerald-600">
                        Saved {formatMoney(item.discount_amount, item.currency)}
                      </span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <div className="grid gap-4 sm:grid-cols-2">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">
                Shipping to
              </h2>
              <p className="mt-3 font-semibold text-slate-900">
                {order.shipping_name}
              </p>
              <p className="mt-0.5 text-sm text-slate-600">
                {order.shipping_phone}
              </p>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                {addressLines.map((line, index) => (
                  <span key={`${index}-${line}`} className="block">
                    {line}
                  </span>
                ))}
              </p>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">
                Delivery note
              </h2>
              <p className="mt-3 text-sm leading-6 text-slate-600">
                {order.customer_note || "No delivery instructions were added."}
              </p>
            </section>
          </div>
        </div>

        <aside className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:sticky lg:top-24">
          <h2 className="text-lg font-bold tracking-tight text-slate-900">
            Payment summary
          </h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-slate-500">Items</dt>
              <dd className="font-semibold text-slate-900">
                {order.item_count}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-slate-500">Subtotal</dt>
              <dd className="font-semibold text-slate-900">
                {formatMoney(order.subtotal, order.currency)}
              </dd>
            </div>
            {Number(order.discount_total) > 0 && (
              <div className="flex items-center justify-between gap-3">
                <dt className="text-emerald-600">Discounts</dt>
                <dd className="font-semibold text-emerald-600">
                  -{formatMoney(order.discount_total, order.currency)}
                </dd>
              </div>
            )}
            {order.coupon_code && (
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-500">
                  Coupon{" "}
                  <span className="font-mono text-xs font-semibold text-slate-700">
                    {order.coupon_code}
                  </span>
                </dt>
                <dd className="font-semibold text-slate-900">
                  -{formatMoney(order.coupon_discount, order.currency)}
                </dd>
              </div>
            )}
            <div className="flex items-center justify-between gap-3">
              <dt className="text-slate-500">Shipping</dt>
              <dd className="font-semibold text-slate-900">
                {Number(order.shipping_total) > 0
                  ? formatMoney(order.shipping_total, order.currency)
                  : "Free"}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
              <dt className="font-semibold text-slate-900">Total</dt>
              <dd className="text-lg font-black text-slate-900">
                {formatMoney(order.total, order.currency)}
              </dd>
            </div>
          </dl>

          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Payment
              </span>
              <span
                className={
                  "inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset " +
                  paymentStatusTone[order.payment_status]
                }
              >
                {paymentStatusLabel(order.payment_status)}
              </span>
            </div>
            {order.paid_at && (
              <p className="mt-2 text-xs text-slate-500">
                Paid {formatOrderDate(order.paid_at)}
              </p>
            )}
            {canPay && (
              <Link
                href={`/orders/${encodeURIComponent(order.number)}/pay`}
                className="mt-3 flex w-full items-center justify-center rounded-lg bg-brand px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-brand-dark"
              >
                {order.payment_status === "pending"
                  ? "Continue payment"
                  : "Pay now"}
              </Link>
            )}
          </div>

          <p className="mt-4 rounded-xl bg-slate-50 px-3.5 py-3 text-xs leading-5 text-slate-500">
            Prices and product details on this order are saved snapshots and do
            not change with the catalog.
          </p>
        </aside>
      </div>
    </main>
  );
}
