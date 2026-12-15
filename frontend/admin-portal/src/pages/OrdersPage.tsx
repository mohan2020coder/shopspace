import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import {
  EmptyState,
  ErrorPanel,
  LoadingPanel,
  Notice,
  PageHeader,
  StatCard,
  StatusBadge,
  TableSkeleton,
  formatMoney,
  initials,
  primaryButton,
  secondaryButton,
} from "../components/ui";
import { apiErrorMessage, ordersApi } from "../lib/api";
import {
  allowedOrderTransitions,
  formatOrderDate,
  orderStatusLabel,
  orderStatusTone,
  orderStatuses,
  paymentStatusLabel,
  paymentStatusTone,
} from "../lib/orders";
import type { AdminOrder, OrderStatus } from "../lib/types";

type StatusFilter = OrderStatus | "all";

export default function OrdersPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [selected, setSelected] = useState<string | null>(null);
  const [nextStatus, setNextStatus] = useState<OrderStatus | "">("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const ordersQuery = useQuery({
    queryKey: ["admin-orders", search, status],
    queryFn: () =>
      ordersApi.list({
        q: search,
        status: status === "all" ? undefined : status,
        page_size: 50,
      }),
  });

  const detailQuery = useQuery({
    queryKey: ["admin-order", selected],
    queryFn: () => ordersApi.get(selected as string),
    enabled: Boolean(selected),
  });

  useEffect(() => {
    setNextStatus("");
  }, [detailQuery.data?.number, detailQuery.data?.status]);

  const orders = ordersQuery.data?.results ?? [];
  const detail = detailQuery.data ?? null;
  const pending = orders.filter((order) => order.status === "pending").length;
  const active = orders.filter(
    (order) => order.status === "confirmed" || order.status === "processing",
  ).length;

  const [shipForm, setShipForm] = useState({ carrier: "", tracking_number: "", tracking_url: "", estimated_delivery_date: "", description: "", location: "" });

  useEffect(() => {
    const s = detailQuery.data?.shipment;
    setShipForm({
      carrier: s?.carrier || "",
      tracking_number: s?.tracking_number || "",
      tracking_url: s?.tracking_url || "",
      estimated_delivery_date: s?.estimated_delivery_date || "",
      description: "",
      location: "",
    });
  }, [detailQuery.data?.number, detailQuery.data?.shipment?.status, detailQuery.data?.shipment?.tracking_number]);

  async function applyStatus(order: AdminOrder) {
    const allowed = allowedOrderTransitions[order.status];
    const target =
      nextStatus && allowed.includes(nextStatus) ? nextStatus : allowed[0];
    if (!target) return;
    if (
      target === "cancelled" &&
      !window.confirm(
        `Cancel ${order.number}? Sold quantities will be returned to inventory.`,
      )
    ) {
      return;
    }

    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await ordersApi.setStatus(order.number, { status: target, ...shipForm, estimated_delivery_date: shipForm.estimated_delivery_date || null });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-orders"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-order", order.number] }),
      ]);
      setNextStatus("");
      setNotice(`${order.number} moved to ${orderStatusLabel[target].toLowerCase()}.`);
    } catch (err) {
      setError(apiErrorMessage(err, "Could not update this order."));
    } finally {
      setSaving(false);
    }
  }

  async function saveShipment(order: AdminOrder) {
    setSaving(true); setError(null); setNotice(null);
    try {
      await ordersApi.updateShipment(order.number, { ...shipForm, estimated_delivery_date: shipForm.estimated_delivery_date || null });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-orders"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-order", order.number] }),
      ]);
      setNotice(`Shipment details saved for ${order.number}.`);
    } catch (err) {
      setError(apiErrorMessage(err, "Could not save shipment details."));
    } finally { setSaving(false); }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Fulfilment"
        title="Orders"
        description="Review every customer order, inspect saved line-item snapshots, and move orders through fulfillment. Cancelling returns sold stock to inventory."
        actions={
          <button
            type="button"
            onClick={() => {
              void ordersQuery.refetch();
              if (selected) void detailQuery.refetch();
            }}
            disabled={ordersQuery.isFetching}
            className={secondaryButton}
          >
            {ordersQuery.isFetching ? "Refreshing…" : "Refresh orders"}
          </button>
        }
      />

      {notice && (
        <Notice tone="success" title={notice} onDismiss={() => setNotice(null)}>
          The customer-facing order status has been updated.
        </Notice>
      )}
      {error && (
        <Notice
          tone="error"
          title="Could not update this order"
          onDismiss={() => setError(null)}
        >
          {error}
        </Notice>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Orders"
          value={ordersQuery.data?.count ?? "-"}
          hint="Matching the current filters"
        />
        <StatCard
          label="Pending"
          value={pending}
          hint="On this page"
          tone="amber"
        />
        <StatCard
          label="In progress"
          value={active}
          hint="Confirmed or processing on this page"
          tone="sky"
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
              placeholder="Order number, email, or name"
              className="mt-1.5 w-72 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm shadow-sm transition placeholder:text-slate-400 focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/10"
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
              className="mt-1.5 w-44 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm shadow-sm focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/10"
            >
              <option value="all">All statuses</option>
              {orderStatuses.map((value) => (
                <option key={value} value={value}>
                  {orderStatusLabel[value]}
                </option>
              ))}
            </select>
          </label>
        </div>
        {(search || status !== "all") && (
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setStatus("all");
            }}
            className="text-sm font-semibold text-slate-500 transition hover:text-slate-900"
          >
            Clear filters
          </button>
        )}
      </div>

      {ordersQuery.isLoading && <TableSkeleton rows={6} />}

      {ordersQuery.isError && (
        <ErrorPanel
          message={apiErrorMessage(ordersQuery.error, "Could not load orders.")}
          onRetry={() => void ordersQuery.refetch()}
        />
      )}

      {ordersQuery.data && (
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            {orders.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                  <thead className="bg-slate-50 text-left text-[11px] uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-5 py-3 font-semibold">Order</th>
                      <th className="px-5 py-3 font-semibold">Customer</th>
                      <th className="px-5 py-3 font-semibold">Placed</th>
                      <th className="px-5 py-3 text-right font-semibold">
                        Total
                      </th>
                      <th className="px-5 py-3 font-semibold">Status</th>
                      <th className="px-5 py-3 text-right font-semibold">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {orders.map((order) => {
                      const customerName =
                        [order.customer.first_name, order.customer.last_name]
                          .filter(Boolean)
                          .join(" ") || order.customer.email;
                      return (
                        <tr
                          key={order.id}
                          className={
                            "transition hover:bg-slate-50/70 " +
                            (selected === order.number ? "bg-brand/5" : "")
                          }
                        >
                          <td className="px-5 py-3.5">
                            <div className="font-mono text-xs font-bold text-slate-900">
                              {order.number}
                            </div>
                            <div className="mt-0.5 text-xs text-slate-500">
                              {order.item_count} item
                              {order.item_count === 1 ? "" : "s"}
                            </div>
                          </td>
                          <td className="px-5 py-3.5">
                            <div className="font-semibold text-slate-900">
                              {customerName}
                            </div>
                            <div className="mt-0.5 text-xs text-slate-500">
                              {order.customer.email}
                            </div>
                          </td>
                          <td className="px-5 py-3.5 text-xs text-slate-600">
                            {formatOrderDate(order.placed_at)}
                          </td>
                          <td className="px-5 py-3.5 text-right font-semibold text-slate-900">
                            {formatMoney(order.total, order.currency)}
                          </td>
                          <td className="px-5 py-3.5">
                            <div className="space-y-1">
                              <StatusBadge tone={orderStatusTone[order.status]}>
                                {orderStatusLabel[order.status]}
                              </StatusBadge>
                              <StatusBadge
                                tone={paymentStatusTone[order.payment_status]}
                              >
                                Payment: {paymentStatusLabel[order.payment_status]}
                              </StatusBadge>
                            </div>
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <button
                              type="button"
                              onClick={() => setSelected(order.number)}
                              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                            >
                              Manage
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
                    ordersQuery.data.count === 0
                      ? "No orders yet"
                      : "No orders match this view"
                  }
                  description={
                    ordersQuery.data.count === 0
                      ? "Customer orders will appear here as soon as checkout is completed."
                      : "Try another status or search term."
                  }
                />
              </div>
            )}
          </div>

          <aside className="rounded-2xl border border-slate-200 bg-white shadow-sm xl:sticky xl:top-24">
            {!selected ? (
              <div className="p-6">
                <EmptyState
                  title="Select an order"
                  description="Choose an order from the list to inspect shipping details, line items, and fulfillment actions."
                />
              </div>
            ) : detailQuery.isLoading ? (
              <LoadingPanel label="Loading order…" />
            ) : detailQuery.isError ? (
              <ErrorPanel
                message={apiErrorMessage(
                  detailQuery.error,
                  "Could not load this order.",
                )}
                onRetry={() => void detailQuery.refetch()}
              />
            ) : detail ? (
              <OrderDetail
                order={detail}
                nextStatus={nextStatus}
                onNextStatus={setNextStatus}
                shipForm={shipForm}
                onShipForm={setShipForm}
                onApply={() => void applyStatus(detail)}
                onSaveShipment={() => void saveShipment(detail)}
                saving={saving}
                onClose={() => setSelected(null)}
              />
            ) : null}
          </aside>
        </div>
      )}
    </div>
  );
}

function OrderDetail({
  order,
  nextStatus,
  onNextStatus,
  shipForm,
  onShipForm,
  onApply,
  onSaveShipment,
  saving,
  onClose,
}: {
  order: AdminOrder;
  nextStatus: OrderStatus | "";
  onNextStatus: (value: OrderStatus | "") => void;
  shipForm: { carrier:string; tracking_number:string; tracking_url:string; estimated_delivery_date:string; description:string; location:string; };
  onShipForm: (v: any) => void;
  onApply: () => void;
  onSaveShipment: () => void;
  saving: boolean;
  onClose: () => void;
}) {
  const allowed = allowedOrderTransitions[order.status];
  const customerName =
    [order.customer.first_name, order.customer.last_name]
      .filter(Boolean)
      .join(" ") || order.customer.email;

  return (
    <div>
      <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
        <div className="min-w-0">
          <p className="font-mono text-xs font-bold text-slate-500">
            {order.number}
          </p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            <StatusBadge tone={orderStatusTone[order.status]}>
              {orderStatusLabel[order.status]}
            </StatusBadge>
            <StatusBadge tone={paymentStatusTone[order.payment_status]}>
              Payment: {paymentStatusLabel[order.payment_status]}
            </StatusBadge>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close order details"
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
            Customer
          </h3>
          <p className="mt-1.5 font-semibold text-slate-900">{customerName}</p>
          <p className="text-xs text-slate-500">{order.customer.email}</p>
          <p className="mt-1 text-xs text-slate-500">
            Placed {formatOrderDate(order.placed_at)}
          </p>
          {order.paid_at && (
            <p className="text-xs text-emerald-600">
              Paid {formatOrderDate(order.paid_at)}
            </p>
          )}
        </section>

        <section>
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-400">
            Ship to
          </h3>
          <p className="mt-1.5 font-semibold text-slate-900">
            {order.shipping_name}
          </p>
          <p className="text-xs text-slate-500">{order.shipping_phone}</p>
          <p className="mt-1 text-xs leading-5 text-slate-600">
            {order.shipping_address1}
            {order.shipping_address2 ? `, ${order.shipping_address2}` : ""}
            <br />
            {order.shipping_city}, {order.shipping_state}{" "}
            {order.shipping_postal_code}
            <br />
            {order.shipping_country}
          </p>
        </section>

        {order.customer_note && (
          <section>
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-400">
              Delivery note
            </h3>
            <p className="mt-1 text-xs leading-5 text-slate-600">
              {order.customer_note}
            </p>
          </section>
        )}

        <section>
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-400">
            Items
          </h3>
          <ul className="mt-2 space-y-2.5">
            {order.items.map((item) => (
              <li key={item.id} className="flex items-center gap-2.5">
                <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-lg bg-slate-100">
                  {item.image_url ? (
                    <img
                      src={item.image_url}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="text-[10px] font-black text-slate-300">
                      {initials(item.product_name)}
                    </span>
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-semibold text-slate-900">
                    {item.product_name}
                  </span>
                  <span className="block truncate text-[11px] text-slate-500">
                    {item.seller_name} · Qty {item.quantity}
                  </span>
                </span>
                <span className="text-xs font-semibold text-slate-900">
                  {formatMoney(item.line_total, item.currency)}
                </span>
              </li>
            ))}
          </ul>
        </section>

                {order.shipment && (
          <section>
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-400">Delivery tracking</h3>
            <div className="mt-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-600">
              <p className="font-semibold text-slate-900">{(order.shipment as any).status_label || order.shipment.status}</p>
              <p className="mt-1">{order.shipment.carrier ? `Carrier: ${order.shipment.carrier}` : 'Carrier pending'}{order.shipment.tracking_number ? ` ? ${order.shipment.tracking_number}` : ''}</p>
              {order.shipment.tracking_url && <a className="mt-1 inline-block font-semibold text-brand hover:underline" href={order.shipment.tracking_url} target="_blank" rel="noreferrer">Tracking link</a>}
            </div>
          </section>
        )}

<section className="rounded-xl bg-slate-50 px-4 py-3">
          <dl className="space-y-2 text-xs">
            <div className="flex justify-between gap-3">
              <dt className="text-slate-500">Subtotal</dt>
              <dd className="font-semibold text-slate-900">
                {formatMoney(order.subtotal, order.currency)}
              </dd>
            </div>
            {Number(order.discount_total) > 0 && (
              <div className="flex justify-between gap-3">
                <dt className="text-emerald-600">Discounts</dt>
                <dd className="font-semibold text-emerald-600">
                  -{formatMoney(order.discount_total, order.currency)}
                </dd>
              </div>
            )}
            {order.coupon_code && (
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">
                  Coupon{" "}
                  <span className="font-mono font-semibold">
                    {order.coupon_code}
                  </span>
                </dt>
                <dd className="font-semibold text-slate-900">
                  -{formatMoney(order.coupon_discount, order.currency)}
                </dd>
              </div>
            )}
            <div className="flex justify-between gap-3">
              <dt className="text-slate-500">Shipping</dt>
              <dd className="font-semibold text-slate-900">{Number(order.shipping_total) > 0 ? formatMoney(order.shipping_total, order.currency) : 'Free'}</dd>
            </div>
            <div className="flex justify-between gap-3 border-t border-slate-200 pt-2">
              <dt className="font-semibold text-slate-700">Total</dt>
              <dd className="text-sm font-black text-slate-900">
                {formatMoney(order.total, order.currency)}
              </dd>
            </div>
          </dl>
        </section>

        {order.status === "cancelled" && order.cancellation_reason && (
          <Notice tone="error" title="Cancellation reason">
            {order.cancellation_reason}
          </Notice>
        )}

        <section className="border-t border-slate-200 pt-4">
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-400">
            Fulfillment
          </h3>
          {allowed.length > 0 ? (
            <div className="mt-2 space-y-2">
              <select
                value={nextStatus || allowed[0]}
                onChange={(event) =>
                  onNextStatus(event.target.value as OrderStatus)
                }
                disabled={saving}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm shadow-sm focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/10 disabled:bg-slate-100"
              >
                {allowed.map((value) => (
                  <option key={value} value={value}>
                    Move to {orderStatusLabel[value]}
                  </option>
                ))}
              </select>
              {(((nextStatus || allowed[0]) === "shipped") || ((nextStatus || allowed[0]) === "delivered") || order.shipment) && (
                <div className="grid gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Shipping / delivery details</p>
                  <input value={shipForm.carrier} onChange={e=>onShipForm({...shipForm, carrier:e.target.value})} placeholder="Carrier (e.g. Delhivery)" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
                  <input value={shipForm.tracking_number} onChange={e=>onShipForm({...shipForm, tracking_number:e.target.value})} placeholder="Tracking number" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
                  <input value={shipForm.tracking_url} onChange={e=>onShipForm({...shipForm, tracking_url:e.target.value})} placeholder="Tracking URL (optional)" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
                  <input type="date" value={shipForm.estimated_delivery_date || ""} onChange={e=>onShipForm({...shipForm, estimated_delivery_date:e.target.value})} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
                  <input value={shipForm.location} onChange={e=>onShipForm({...shipForm, location:e.target.value})} placeholder="Location / hub (optional)" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
                  <input value={shipForm.description} onChange={e=>onShipForm({...shipForm, description:e.target.value})} placeholder="Status note (optional)" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
                </div>
              )}
              <button
                type="button"
                onClick={onApply}
                disabled={saving}
                className={primaryButton + " w-full"}
              >
                {saving ? "Updating…" : "Update status"}
              </button>
            </div>
          ) : (
            <div className="mt-2 space-y-2">
              <p className="text-xs leading-5 text-slate-500">This order is {orderStatusLabel[order.status].toLowerCase()} and has no further status changes.</p>
              {order.shipment && (
                <div className="grid gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Shipping / delivery details</p>
                  <input value={shipForm.carrier} onChange={e=>onShipForm({...shipForm, carrier:e.target.value})} placeholder="Carrier" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
                  <input value={shipForm.tracking_number} onChange={e=>onShipForm({...shipForm, tracking_number:e.target.value})} placeholder="Tracking number" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
                  <input value={shipForm.tracking_url} onChange={e=>onShipForm({...shipForm, tracking_url:e.target.value})} placeholder="Tracking URL" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
                  <input type="date" value={shipForm.estimated_delivery_date || ""} onChange={e=>onShipForm({...shipForm, estimated_delivery_date:e.target.value})} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
                  <button type="button" onClick={onSaveShipment} disabled={saving} className={secondaryButton + " w-full"}>{saving ? "Saving..." : "Save shipment details"}</button>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
