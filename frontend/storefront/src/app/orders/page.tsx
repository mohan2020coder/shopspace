"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { apiErrorMessage, ordersApi } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { formatMoney } from "@/lib/format";
import {
  formatOrderDate,
  orderStatuses,
  orderStatusLabel,
  orderStatusTone,
  paymentStatusTone,
} from "@/lib/orders";
import type { Order, OrderStatus } from "@/lib/types";

type StatusFilter = OrderStatus | "all";

export default function OrdersPage() {
  const { user, loading: authLoading } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const result = await ordersApi.list({
        status: filter === "all" ? undefined : filter,
        page_size: 50,
      });
      setOrders(result.results);
    } catch (err) {
      setError(apiErrorMessage(err, "Could not load your orders."));
    } finally {
      setLoading(false);
    }
  }, [user, filter]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setOrders([]);
      return;
    }
    void load();
  }, [authLoading, user, load]);

  if (authLoading) {
    return (
      <main className="mx-auto max-w-6xl px-6 py-12">
        <p className="text-sm text-slate-500">Loading your orders…</p>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="mx-auto max-w-lg px-6 py-16 text-center">
        <h1 className="text-2xl font-bold text-slate-900">
          Sign in to see your orders
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          Order history, delivery status and cancellations live in your account.
        </p>
        <Link
          href="/login?next=/orders"
          className="mt-6 inline-flex rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-dark"
        >
          Sign in
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-brand">
            Your account
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
            Orders
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Track delivery and review what you have purchased.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <select
            value={filter}
            onChange={(event) =>
              setFilter(event.target.value as StatusFilter)
            }
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/10"
            aria-label="Filter orders by status"
          >
            <option value="all">All statuses</option>
            {orderStatuses.map((status) => (
              <option key={status} value={status}>
                {orderStatusLabel(status)}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-60"
          >
            {loading ? "Refreshing…" : "Refresh"}
          </button>
        </div>
      </div>

      {error && (
        <p className="mt-5 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </p>
      )}

      {loading && orders.length === 0 ? (
        <div className="mt-6 space-y-3">
          {[0, 1, 2].map((row) => (
            <div
              key={row}
              className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <h2 className="text-lg font-bold text-slate-900">
            {filter === "all"
              ? "You have not placed an order yet"
              : `No ${orderStatusLabel(filter).toLowerCase()} orders`}
          </h2>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-500">
            {filter === "all"
              ? "When you check out, your order and its delivery status will appear here."
              : "Try another status filter to see the rest of your history."}
          </p>
          <Link
            href="/products"
            className="mt-5 inline-flex rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-dark"
          >
            Browse products
          </Link>
        </div>
      ) : (
        <div className="mt-6 space-y-3">
          {orders.map((order) => (
            <article
              key={order.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-slate-300"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/orders/${encodeURIComponent(order.number)}`}
                      className="font-mono text-sm font-bold text-slate-900 hover:text-brand"
                    >
                      {order.number}
                    </Link>
                    <span
                      className={
                        "inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold capitalize ring-1 ring-inset " +
                        orderStatusTone[order.status]
                      }
                    >
                      {order.status}
                    </span>
                    <span
                      className={
                        "inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset " +
                        paymentStatusTone[order.payment_status]
                      }
                    >
                      {order.payment_status === "paid"
                        ? "Paid"
                        : order.payment_status === "unpaid"
                          ? "Payment due"
                          : `Payment ${order.payment_status}`}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Placed {formatOrderDate(order.placed_at)} ·{" "}
                    {order.item_count} item{order.item_count === 1 ? "" : "s"}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-lg font-black text-slate-900">
                    {formatMoney(order.total, order.currency)}
                  </p>
                  {order.payment_status !== "paid" &&
                    (order.status === "pending" ||
                      order.status === "confirmed") && (
                      <Link
                        href={`/orders/${encodeURIComponent(order.number)}/pay`}
                        className="mt-2 flex justify-end text-xs font-bold text-amber-700 hover:underline"
                      >
                        Pay now →
                      </Link>
                    )}
                  <Link
                    href={`/orders/${encodeURIComponent(order.number)}`}
                    className="mt-1 inline-flex text-xs font-semibold text-brand hover:underline"
                  >
                    View details
                  </Link>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                {order.items.slice(0, 4).map((item) => (
                  <span
                    key={item.id}
                    className="rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-600"
                  >
                    {item.product_name} × {item.quantity}
                  </span>
                ))}
                {order.items.length > 4 && (
                  <span className="rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-500">
                    +{order.items.length - 4} more
                  </span>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
