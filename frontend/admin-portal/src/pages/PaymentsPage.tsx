import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import {
  EmptyState,
  ErrorPanel,
  LoadingPanel,
  PageHeader,
  StatCard,
  StatusBadge,
  TableSkeleton,
  formatMoney,
  secondaryButton,
} from "../components/ui";
import { apiErrorMessage, paymentsApi } from "../lib/api";
import {
  formatOrderDate,
  orderStatusLabel,
  orderStatusTone,
  paymentAttemptLabel,
  paymentAttemptStatuses,
  paymentAttemptTone,
} from "../lib/orders";
import type { AdminPayment, PaymentAttemptStatus } from "../lib/types";

type StatusFilter = PaymentAttemptStatus | "all";

export default function PaymentsPage() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [provider, setProvider] = useState("");
  const [selected, setSelected] = useState<string | null>(null);

  const paymentsQuery = useQuery({
    queryKey: ["admin-payments", search, status, provider],
    queryFn: () =>
      paymentsApi.list({
        q: search,
        status: status === "all" ? undefined : status,
        provider: provider.trim() || undefined,
        page_size: 50,
      }),
  });

  const detailQuery = useQuery({
    queryKey: ["admin-payment", selected],
    queryFn: () => paymentsApi.get(selected as string),
    enabled: Boolean(selected),
  });

  const payments = paymentsQuery.data?.results ?? [];
  const paid = payments.filter((payment) => payment.status === "paid").length;
  const failed = payments.filter((payment) => payment.status === "failed").length;
  const detail = detailQuery.data ?? null;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Revenue"
        title="Payments"
        description="Audit every gateway attempt, trace signed webhook outcomes, and confirm which orders have been paid."
        actions={
          <button
            type="button"
            onClick={() => {
              void paymentsQuery.refetch();
              if (selected) void detailQuery.refetch();
            }}
            disabled={paymentsQuery.isFetching}
            className={secondaryButton}
          >
            {paymentsQuery.isFetching ? "Refreshing…" : "Refresh payments"}
          </button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Payment attempts"
          value={paymentsQuery.data?.count ?? "-"}
          hint="Matching the current filters"
        />
        <StatCard
          label="Paid"
          value={paid}
          hint="On this page"
          tone="emerald"
        />
        <StatCard
          label="Failed"
          value={failed}
          hint="On this page"
          tone={failed > 0 ? "rose" : "slate"}
        />
      </div>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap gap-3">
          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Search
            </span>
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Reference, order, email, payment ID"
              className="mt-1.5 w-80 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm shadow-sm transition placeholder:text-slate-400 focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/10"
            />
          </label>
          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Status
            </span>
            <select
              value={status}
              onChange={(event) =>
                setStatus(event.target.value as StatusFilter)
              }
              className="mt-1.5 w-40 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm shadow-sm focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/10"
            >
              <option value="all">All statuses</option>
              {paymentAttemptStatuses.map((value) => (
                <option key={value} value={value}>
                  {paymentAttemptLabel[value]}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Provider
            </span>
            <input
              type="search"
              value={provider}
              onChange={(event) => setProvider(event.target.value)}
              placeholder="sandbox"
              className="mt-1.5 w-36 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm shadow-sm transition placeholder:text-slate-400 focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/10"
            />
          </label>
        </div>
        {(search || status !== "all" || provider.trim()) && (
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setStatus("all");
              setProvider("");
            }}
            className="text-sm font-semibold text-slate-500 transition hover:text-slate-900"
          >
            Clear filters
          </button>
        )}
      </div>

      {paymentsQuery.isLoading && <TableSkeleton rows={6} />}

      {paymentsQuery.isError && (
        <ErrorPanel
          message={apiErrorMessage(
            paymentsQuery.error,
            "Could not load payments.",
          )}
          onRetry={() => void paymentsQuery.refetch()}
        />
      )}

      {paymentsQuery.data && (
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            {payments.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                  <thead className="bg-slate-50 text-left text-[11px] uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-5 py-3 font-semibold">Reference</th>
                      <th className="px-5 py-3 font-semibold">Order</th>
                      <th className="px-5 py-3 font-semibold">Customer</th>
                      <th className="px-5 py-3 text-right font-semibold">
                        Amount
                      </th>
                      <th className="px-5 py-3 font-semibold">Status</th>
                      <th className="px-5 py-3 text-right font-semibold">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {payments.map((payment) => {
                      const customerName =
                        [payment.customer.first_name, payment.customer.last_name]
                          .filter(Boolean)
                          .join(" ") || payment.customer.email;
                      return (
                        <tr
                          key={payment.reference}
                          className={
                            "transition hover:bg-slate-50/70 " +
                            (selected === payment.reference ? "bg-brand/5" : "")
                          }
                        >
                          <td className="px-5 py-3.5">
                            <div className="font-mono text-xs font-bold text-slate-900">
                              {payment.reference}
                            </div>
                            <div className="mt-0.5 text-xs capitalize text-slate-500">
                              {payment.provider} · {payment.method || "—"}
                            </div>
                          </td>
                          <td className="px-5 py-3.5">
                            <div className="font-mono text-xs font-semibold text-slate-900">
                              {payment.order_number}
                            </div>
                            <div className="mt-0.5 text-xs text-slate-500">
                              {formatOrderDate(payment.created_at)}
                            </div>
                          </td>
                          <td className="px-5 py-3.5">
                            <div className="font-semibold text-slate-900">
                              {customerName}
                            </div>
                            <div className="mt-0.5 text-xs text-slate-500">
                              {payment.customer.email}
                            </div>
                          </td>
                          <td className="px-5 py-3.5 text-right font-semibold text-slate-900">
                            {formatMoney(payment.amount, payment.currency)}
                          </td>
                          <td className="px-5 py-3.5">
                            <StatusBadge
                              tone={paymentAttemptTone[payment.status]}
                            >
                              {paymentAttemptLabel[payment.status]}
                            </StatusBadge>
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <button
                              type="button"
                              onClick={() => setSelected(payment.reference)}
                              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                            >
                              Inspect
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-6">
                <EmptyState
                  title={
                    paymentsQuery.data.count === 0
                      ? "No payments yet"
                      : "No payments match this view"
                  }
                  description={
                    paymentsQuery.data.count === 0
                      ? "Payment attempts appear here when customers check out."
                      : "Try another status, provider, or search term."
                  }
                />
              </div>
            )}
          </div>

          <aside className="rounded-2xl border border-slate-200 bg-white shadow-sm xl:sticky xl:top-24">
            {!selected ? (
              <div className="p-6">
                <EmptyState
                  title="Select a payment"
                  description="Choose a payment attempt to inspect provider details, failures, and the linked order."
                />
              </div>
            ) : detailQuery.isLoading ? (
              <LoadingPanel label="Loading payment…" />
            ) : detailQuery.isError ? (
              <ErrorPanel
                message={apiErrorMessage(
                  detailQuery.error,
                  "Could not load this payment.",
                )}
                onRetry={() => void detailQuery.refetch()}
              />
            ) : detail ? (
              <PaymentDetail
                payment={detail}
                onClose={() => setSelected(null)}
              />
            ) : null}
          </aside>
        </div>
      )}
    </div>
  );
}

function PaymentDetail({
  payment,
  onClose,
}: {
  payment: AdminPayment;
  onClose: () => void;
}) {
  const customerName =
    [payment.customer.first_name, payment.customer.last_name]
      .filter(Boolean)
      .join(" ") || payment.customer.email;

  return (
    <div>
      <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
        <div className="min-w-0">
          <p className="truncate font-mono text-xs font-bold text-slate-500">
            {payment.reference}
          </p>
          <div className="mt-1 space-y-1">
            <StatusBadge tone={paymentAttemptTone[payment.status]}>
              {paymentAttemptLabel[payment.status]}
            </StatusBadge>
            <StatusBadge tone={orderStatusTone[payment.order_status]}>
              Order: {orderStatusLabel[payment.order_status]}
            </StatusBadge>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close payment details"
          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="h-4 w-4"
            aria-hidden="true"
          >
            <path d="m6 6 12 12M18 6 6 18" strokeLinecap="round" />
          </svg>
        </button>
      </div>

      <div className="space-y-5 p-5">
        <section>
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-400">
            Amount
          </h3>
          <p className="mt-1.5 text-2xl font-black text-slate-900">
            {formatMoney(payment.amount, payment.currency)}
          </p>
          <p className="mt-1 text-xs capitalize text-slate-500">
            {payment.provider} · {payment.method || "No method yet"}
          </p>
        </section>

        <section>
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-400">
            Order & customer
          </h3>
          <p className="mt-1.5 font-mono text-xs font-semibold text-slate-900">
            {payment.order_number}
          </p>
          <p className="mt-1 text-xs text-slate-600">{customerName}</p>
          <p className="text-xs text-slate-500">{payment.customer.email}</p>
        </section>

        <section>
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-400">
            Timeline
          </h3>
          <dl className="mt-2 space-y-1.5 text-xs">
            <div className="flex justify-between gap-3">
              <dt className="text-slate-500">Created</dt>
              <dd className="font-semibold text-slate-900">
                {formatOrderDate(payment.created_at)}
              </dd>
            </div>
            {payment.paid_at && (
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Paid</dt>
                <dd className="font-semibold text-emerald-600">
                  {formatOrderDate(payment.paid_at)}
                </dd>
              </div>
            )}
            {payment.failed_at && (
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Failed</dt>
                <dd className="font-semibold text-rose-600">
                  {formatOrderDate(payment.failed_at)}
                </dd>
              </div>
            )}
            {payment.cancelled_at && (
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Cancelled</dt>
                <dd className="font-semibold text-slate-700">
                  {formatOrderDate(payment.cancelled_at)}
                </dd>
              </div>
            )}
          </dl>
        </section>

        <section>
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-400">
            Provider identifiers
          </h3>
          <dl className="mt-2 space-y-1.5 text-xs">
            <div className="flex justify-between gap-3">
              <dt className="text-slate-500">Order ID</dt>
              <dd className="truncate font-mono text-slate-700">
                {payment.provider_order_id || "—"}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-slate-500">Payment ID</dt>
              <dd className="truncate font-mono text-slate-700">
                {payment.provider_payment_id || "—"}
              </dd>
            </div>
          </dl>
        </section>

        {(payment.failure_code || payment.failure_message) && (
          <section className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3">
            <h3 className="text-xs font-bold uppercase tracking-wide text-rose-700">
              Failure
            </h3>
            {payment.failure_code && (
              <p className="mt-1 font-mono text-xs text-rose-700">
                {payment.failure_code}
              </p>
            )}
            {payment.failure_message && (
              <p className="mt-1 text-xs leading-5 text-rose-700">
                {payment.failure_message}
              </p>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
