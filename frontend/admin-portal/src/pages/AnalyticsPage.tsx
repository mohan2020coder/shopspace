import { useEffect, useState } from "react";

import { ErrorPanel, PageHeader, StatCard } from "../components/ui";
import { ApiError, analyticsApi, apiErrorMessage } from "../lib/api";
import type {
  AdminAnalytics,
  AnalyticsSalePoint,
  AnalyticsStatusCount,
} from "../lib/types";

type BucketLike = {
  currency: string;
  amount?: string;
  revenue?: string;
};

const DAY_OPTIONS = [7, 30, 90];

function bucketValue(bucket: BucketLike | null | undefined): string {
  return bucket?.revenue ?? bucket?.amount ?? "0.00";
}

function primaryBucket<T extends BucketLike>(buckets: T[]): T | null {
  return buckets.reduce<T | null>(
    (best, bucket) =>
      !best || Number(bucketValue(bucket)) > Number(bucketValue(best)) ? bucket : best,
    null,
  );
}

function formatMoney(value: string, currency: string): string {
  const amount = Number(value || 0);
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
  }).format(new Date(value));
}

function StatusList({ rows }: { rows: AnalyticsStatusCount[] }) {
  if (!rows.length) {
    return <p className="text-sm text-slate-500">No data in this period.</p>;
  }
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  return (
    <div className="space-y-3">
      {rows.map((row) => (
        <div key={`${row.status}-${row.label}`}>
          <div className="flex items-center justify-between text-xs font-medium text-slate-600">
            <span>{row.label}</span>
            <span>{row.count}</span>
          </div>
          <div className="mt-1 h-2 rounded-full bg-slate-100">
            <div
              className="h-2 rounded-full bg-brand"
              style={{ width: `${total ? Math.max(3, (row.count / total) * 100) : 0}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

function SalesChart({
  points,
  currency,
}: {
  points: AnalyticsSalePoint[];
  currency: string;
}) {
  const rows = points.filter((point) => point.currency === currency);
  if (!rows.length) {
    return <p className="py-16 text-center text-sm text-slate-500">No sales in this period.</p>;
  }
  const max = Math.max(...rows.map((point) => Number(point.revenue)), 1);
  return (
    <div className="flex h-52 items-end gap-1 overflow-x-auto rounded-xl bg-slate-50 p-3">
      {rows.map((point) => (
        <div
          key={point.date}
          title={`${formatDate(point.date)}: ${formatMoney(point.revenue, currency)} from ${point.orders} orders`}
          className="group flex h-full min-w-[8px] flex-1 flex-col justify-end"
        >
          <div
            className="w-full rounded-t bg-brand/80 transition group-hover:bg-brand"
            style={{ height: `${Math.max(3, (Number(point.revenue) / max) * 100)}%` }}
          />
        </div>
      ))}
    </div>
  );
}

export default function AnalyticsPage() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState<AdminAnalytics | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState<"" | "csv" | "xlsx" | "pdf">("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    analyticsApi
      .get(days)
      .then((payload) => {
        if (active) setData(payload);
      })
      .catch((err) => {
        if (active) setError(apiErrorMessage(err, "Unable to load analytics."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [days, reloadKey]);

  const revenue = primaryBucket(data?.summary.revenue_by_currency ?? []);
  const currency = revenue?.currency ?? "INR";
  const commission = primaryBucket(data?.summary.commission_by_currency ?? []);

  async function handleExport(format: "csv" | "xlsx" | "pdf") {
    setExporting(format);
    setError("");
    try {
      await analyticsApi.exportReport(days, format);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setError("Export endpoint not found. Restart the backend server to load the latest analytics routes.");
      } else {
        setError(apiErrorMessage(err, "Unable to export analytics report."));
      }
    } finally {
      setExporting("");
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Insights"
        title="Reporting and analytics"
        description="Marketplace performance, revenue trends, catalog health, and seller contribution."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={days}
              onChange={(event) => setDays(Number(event.target.value))}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700"
            >
              {DAY_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  Last {option} days
                </option>
              ))}
            </select>
            {(["csv", "xlsx", "pdf"] as const).map((format) => (
              <button
                key={format}
                type="button"
                disabled={exporting !== ""}
                onClick={() => void handleExport(format)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {exporting === format ? "Exporting..." : `Export ${format}`}
              </button>
            ))}
          </div>
        }
      />

      {error && (
        <ErrorPanel
          message={error}
          onRetry={() => setReloadKey((value) => value + 1)}
        />
      )}

      {!data && loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center text-sm text-slate-500">
          Loading analytics…
        </div>
      ) : null}

      {data ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Revenue"
              value={formatMoney(bucketValue(revenue), currency)}
              hint={`${data.summary.paid_orders} paid orders`}
            />
            <StatCard
              label="Orders"
              value={data.summary.orders}
              hint={`${data.summary.cancelled_orders} cancelled`}
              tone="amber"
            />
            <StatCard
              label="Units sold"
              value={data.summary.units_sold}
              hint={`${data.summary.customers} customers`}
              tone="emerald"
            />
            <StatCard
              label="Marketplace commission"
              value={formatMoney(bucketValue(commission), commission?.currency ?? currency)}
              hint={`${data.summary.approved_sellers} approved sellers`}
              tone="sky"
            />
          </div>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Revenue trend</h2>
                <p className="text-xs text-slate-500">
                  {formatDate(data.range.start)} – {formatDate(data.range.end)} · {currency}
                </p>
              </div>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                Daily paid orders
              </span>
            </div>
            <SalesChart points={data.sales} currency={currency} />
          </section>

          <div className="grid gap-6 xl:grid-cols-2">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-4 text-lg font-bold text-slate-900">Top products</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-xs uppercase tracking-wide text-slate-400">
                    <tr>
                      <th className="pb-2">Product</th>
                      <th className="pb-2 text-right">Units</th>
                      <th className="pb-2 text-right">Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.top_products.map((product) => (
                      <tr key={`${product.slug}-${product.currency}`}>
                        <td className="py-3 pr-3">
                          <p className="font-semibold text-slate-800">{product.name}</p>
                          <p className="text-xs text-slate-500">{product.seller_name}</p>
                        </td>
                        <td className="py-3 text-right text-slate-600">{product.units}</td>
                        <td className="py-3 text-right font-semibold text-slate-800">
                          {formatMoney(product.revenue, product.currency)}
                        </td>
                      </tr>
                    ))}
                    {!data.top_products.length && (
                      <tr>
                        <td colSpan={3} className="py-8 text-center text-slate-500">
                          No product sales in this period.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-4 text-lg font-bold text-slate-900">Top sellers</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-xs uppercase tracking-wide text-slate-400">
                    <tr>
                      <th className="pb-2">Seller</th>
                      <th className="pb-2 text-right">Orders</th>
                      <th className="pb-2 text-right">Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.top_sellers.map((seller) => (
                      <tr key={`${seller.seller_id}-${seller.currency}`}>
                        <td className="py-3 pr-3">
                          <p className="font-semibold text-slate-800">{seller.store_name}</p>
                          <p className="text-xs text-slate-500">{seller.email}</p>
                        </td>
                        <td className="py-3 text-right text-slate-600">{seller.order_count}</td>
                        <td className="py-3 text-right font-semibold text-slate-800">
                          {formatMoney(seller.revenue, seller.currency)}
                        </td>
                      </tr>
                    ))}
                    {!data.top_sellers.length && (
                      <tr>
                        <td colSpan={3} className="py-8 text-center text-slate-500">
                          No seller sales in this period.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-4 text-lg font-bold text-slate-900">Order status</h2>
              <StatusList rows={data.order_statuses} />
            </section>
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-4 text-lg font-bold text-slate-900">Payment status</h2>
              <StatusList rows={data.payment_statuses} />
            </section>
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-4 text-lg font-bold text-slate-900">Operations</h2>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-xs text-slate-500">Products</p>
                  <p className="mt-1 text-lg font-bold text-slate-900">{data.summary.products}</p>
                </div>
                <div className="rounded-xl bg-amber-50 p-3">
                  <p className="text-xs text-amber-700">Pending products</p>
                  <p className="mt-1 text-lg font-bold text-amber-900">{data.summary.pending_products}</p>
                </div>
                <div className="rounded-xl bg-rose-50 p-3">
                  <p className="text-xs text-rose-700">Stock alerts</p>
                  <p className="mt-1 text-lg font-bold text-rose-900">{data.summary.stock.alerts}</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-xs text-slate-500">Returns</p>
                  <p className="mt-1 text-lg font-bold text-slate-900">{data.summary.returns_requested}</p>
                </div>
              </div>
            </section>
          </div>
        </>
      ) : null}
    </div>
  );
}
