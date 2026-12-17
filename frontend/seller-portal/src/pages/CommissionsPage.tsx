import { useEffect, useMemo, useState } from "react";

import { ErrorPanel, LoadingPanel, PageHeader, StatCard, StatusBadge, formatMoney } from "../components/ui";
import { apiErrorMessage, commissionsApi } from "../lib/api";
import type { CommissionRecord, CommissionSummary, Settlement } from "../lib/types";

type RecordFilter = "all" | "ready" | "awaiting" | "settled" | "refunded";
type SettlementFilter = "all" | "pending" | "paid" | "cancelled";

function moneyBuckets(buckets: CommissionSummary["ready_by_currency"] | { currency: string; seller_earning: string }[]) {
  if (!buckets.length) return "0.00";
  return buckets.map((b) => `${b.currency} ${formatMoney(b.seller_earning, b.currency)}`).join(" ? ");
}

function recordBadge(status: CommissionRecord["status"], hasSettlement: boolean) {
  if (status === "pending" && hasSettlement) return <StatusBadge tone="amber">Awaiting payout</StatusBadge>;
  if (status === "pending") return <StatusBadge tone="sky">Ready to settle</StatusBadge>;
  if (status === "settled") return <StatusBadge tone="emerald">Paid out</StatusBadge>;
  return <StatusBadge tone="rose">Refunded</StatusBadge>;
}

function settlementBadge(status: Settlement["status"]) {
  if (status === "pending") return <StatusBadge tone="amber">Pending payment</StatusBadge>;
  if (status === "paid") return <StatusBadge tone="emerald">Paid</StatusBadge>;
  return <StatusBadge tone="slate">Cancelled</StatusBadge>;
}

export default function CommissionsPage() {
  const [records, setRecords] = useState<CommissionRecord[]>([]);
  const [settlements, setSettlements] = useState<Settlement[]>([]);
  const [summary, setSummary] = useState<CommissionSummary | null>(null);
  const [recordFilter, setRecordFilter] = useState<RecordFilter>("all");
  const [settlementFilter, setSettlementFilter] = useState<SettlementFilter>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    const [r, s, sum] = await Promise.all([commissionsApi.list(), commissionsApi.settlements(), commissionsApi.summary()]);
    setRecords(r); setSettlements(s); setSummary(sum);
  };

  useEffect(() => {
    setLoading(true);
    load().catch((e) => setError(apiErrorMessage(e, "Failed to load commissions."))).finally(() => setLoading(false));
  }, []);

  const filteredRecords = useMemo(() => records.filter((r) => {
    if (recordFilter === "ready") return r.status === "pending" && !r.settlement;
    if (recordFilter === "awaiting") return r.status === "pending" && !!r.settlement;
    if (recordFilter === "settled") return r.status === "settled";
    if (recordFilter === "refunded") return r.status === "refunded";
    return true;
  }), [records, recordFilter]);

  const filteredSettlements = useMemo(() => settlements.filter((s) => settlementFilter === "all" ? true : s.status === settlementFilter), [settlements, settlementFilter]);

  if (loading) return <LoadingPanel label="Loading commissions and settlements..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Earnings"
        title="Commissions & settlements"
        description="See what you earned from each sold item, what ShopSphere keeps as commission, and which payouts are ready, pending, or already paid."
      />

      {error && <ErrorPanel message={error} onRetry={() => { setError(null); setLoading(true); load().catch((e) => setError(apiErrorMessage(e))).finally(() => setLoading(false)); }} />}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Ready to settle" value={summary?.ready_count ?? 0} hint={moneyBuckets(summary?.ready_by_currency ?? [])} tone="sky" />
        <StatCard label="Awaiting payout" value={summary?.awaiting_count ?? 0} hint={moneyBuckets(summary?.awaiting_by_currency ?? [])} tone="amber" />
        <StatCard label="Paid out" value={summary?.settled_count ?? 0} hint={moneyBuckets(summary?.settled_by_currency ?? [])} tone="emerald" />
        <StatCard label="Refunded" value={summary?.refunded_count ?? 0} hint="Commission removed because the order was refunded" tone="rose" />
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600 shadow-sm">
        <span className="font-semibold text-slate-900">How it works:</span> A commission record is created when a paid order item is recorded. <span className="font-medium">Ready to settle</span> means admin can include it in a payout batch. <span className="font-medium">Awaiting payout</span> means it is in a settlement but not paid yet. <span className="font-medium">Paid out</span> means the payout was completed.
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <div>
            <h2 className="font-medium text-slate-900">Commission records</h2>
            <p className="text-xs text-slate-500">Per sold item: gross sale, marketplace commission, and your earning.</p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            {([["all","All"],["ready","Ready to settle"],["awaiting","Awaiting payout"],["settled","Paid out"],["refunded","Refunded"]] as const).map(([value,label]) => (
              <button key={value} type="button" onClick={() => setRecordFilter(value)} className={`rounded-full px-3 py-1.5 ring-1 ring-inset ${recordFilter===value ? "bg-slate-900 text-white ring-slate-900" : "bg-white text-slate-600 ring-slate-200 hover:bg-slate-50"}`}>{label}</button>
            ))}
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-slate-500"><tr><th className="p-3 text-left font-medium">Order / product</th><th className="p-3 text-left font-medium">Gross</th><th className="p-3 text-left font-medium">Commission</th><th className="p-3 text-left font-medium">Your earning</th><th className="p-3 text-left font-medium">Status</th><th className="p-3 text-left font-medium">Settlement</th></tr></thead>
            <tbody>
              {filteredRecords.map((r) => (
                <tr key={r.id} className="border-t border-slate-100 align-top">
                  <td className="p-3"><div className="font-medium text-slate-900">{r.order_number}</div><div className="text-xs text-slate-500">{r.product_name}</div></td>
                  <td className="p-3">{r.currency} {formatMoney(r.gross_amount, r.currency)}</td>
                  <td className="p-3"><div>{r.currency} {formatMoney(r.commission_amount, r.currency)}</div><div className="text-xs text-slate-400">{r.commission_rate}%</div></td>
                  <td className="p-3 font-medium text-slate-900">{r.currency} {formatMoney(r.seller_earning, r.currency)}</td>
                  <td className="p-3">{recordBadge(r.status, !!r.settlement)}</td>
                  <td className="p-3 text-xs text-slate-500">{r.settlement_reference || (r.status === "pending" ? "Not in settlement yet" : "-")}</td>
                </tr>
              ))}
              {!filteredRecords.length && <tr><td className="p-6 text-slate-500" colSpan={6}>No commission records match this filter.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <div>
            <h2 className="font-medium text-slate-900">Settlements</h2>
            <p className="text-xs text-slate-500">Payout batches created by admin. Pending means payout not sent yet.</p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            {([["all","All"],["pending","Pending payment"],["paid","Paid"],["cancelled","Cancelled"]] as const).map(([value,label]) => (
              <button key={value} type="button" onClick={() => setSettlementFilter(value)} className={`rounded-full px-3 py-1.5 ring-1 ring-inset ${settlementFilter===value ? "bg-slate-900 text-white ring-slate-900" : "bg-white text-slate-600 ring-slate-200 hover:bg-slate-50"}`}>{label}</button>
            ))}
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-slate-500"><tr><th className="p-3 text-left font-medium">Reference</th><th className="p-3 text-left font-medium">Gross</th><th className="p-3 text-left font-medium">Commission</th><th className="p-3 text-left font-medium">Your payout</th><th className="p-3 text-left font-medium">Status</th><th className="p-3 text-left font-medium">Paid at</th></tr></thead>
            <tbody>
              {filteredSettlements.map((s) => (
                <tr key={s.id} className="border-t border-slate-100">
                  <td className="p-3"><div className="font-medium text-slate-900">{s.reference}</div><div className="text-xs text-slate-400">{new Date(s.created_at).toLocaleString()}</div></td>
                  <td className="p-3">{s.currency} {formatMoney(s.gross_amount, s.currency)}</td>
                  <td className="p-3">{s.currency} {formatMoney(s.commission_amount, s.currency)}</td>
                  <td className="p-3 font-medium text-slate-900">{s.currency} {formatMoney(s.seller_earning, s.currency)}</td>
                  <td className="p-3">{settlementBadge(s.status)}</td>
                  <td className="p-3 text-xs text-slate-500">{s.paid_at ? new Date(s.paid_at).toLocaleString() : "Not paid yet"}</td>
                </tr>
              ))}
              {!filteredSettlements.length && <tr><td className="p-6 text-slate-500" colSpan={6}>No settlements match this filter.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
