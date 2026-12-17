import { useEffect, useMemo, useState } from "react";

import { ErrorPanel, LoadingPanel, Notice, PageHeader, StatCard, StatusBadge, formatMoney } from "../components/ui";
import { apiErrorMessage, commissionsApi, sellersApi } from "../lib/api";
import type { AdminCommissionSummary, CommissionCurrencyBucket, CommissionRecord, SellerProfile, Settlement } from "../lib/types";

type RecordFilter = "all" | "ready" | "awaiting" | "settled" | "refunded";
type SettlementFilter = "all" | "pending" | "paid" | "cancelled";

function moneyBuckets(buckets: CommissionCurrencyBucket[] | { currency: string; seller_earning: string }[]) {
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

function sellerLabel(seller: SellerProfile) {
  const name = seller.store_name || seller.user.email;
  return `${name} (#${seller.user.id})`;
}

export default function CommissionsPage() {
  const [records, setRecords] = useState<CommissionRecord[]>([]);
  const [settlements, setSettlements] = useState<Settlement[]>([]);
  const [sellers, setSellers] = useState<SellerProfile[]>([]);
  const [summary, setSummary] = useState<AdminCommissionSummary | null>(null);
  const [sellerId, setSellerId] = useState("");
  const [recordFilter, setRecordFilter] = useState<RecordFilter>("all");
  const [settlementFilter, setSettlementFilter] = useState<SettlementFilter>("all");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = async () => {
    const [r, s, sum, sellerList] = await Promise.all([
      commissionsApi.list(),
      commissionsApi.settlements(),
      commissionsApi.summary(),
      sellersApi.list(),
    ]);
    setRecords(r);
    setSettlements(s);
    setSummary(sum);
    setSellers(sellerList);
  };

  useEffect(() => {
    setLoading(true);
    load()
      .catch((e) => setError(apiErrorMessage(e, "Failed to load commissions.")))
      .finally(() => setLoading(false));
  }, []);

  const selectedSeller = useMemo(
    () => sellers.find((s) => String(s.user.id) === sellerId) || null,
    [sellers, sellerId],
  );
  const selectedSummary = useMemo(
    () => summary?.sellers.find((s) => String(s.seller_id) === sellerId) || null,
    [summary, sellerId],
  );

  const filteredRecords = useMemo(() => records.filter((r) => {
    if (recordFilter === "ready") return r.status === "pending" && !r.settlement;
    if (recordFilter === "awaiting") return r.status === "pending" && !!r.settlement;
    if (recordFilter === "settled") return r.status === "settled";
    if (recordFilter === "refunded") return r.status === "refunded";
    return true;
  }), [records, recordFilter]);

  const filteredSettlements = useMemo(() => settlements.filter((s) => {
    if (settlementFilter === "all") return true;
    return s.status === settlementFilter;
  }), [settlements, settlementFilter]);

  async function createSettlement() {
    if (!sellerId) return;
    setBusy("create"); setError(null); setNotice(null);
    try {
      const created = await commissionsApi.createSettlement(Number(sellerId));
      setNotice(`Settlement ${created.reference} created for ${created.seller_name}. It now appears as "Awaiting payout" until you mark it paid.`);
      await load();
    } catch (e) {
      setError(apiErrorMessage(e, "Failed to create settlement."));
    } finally {
      setBusy("");
    }
  }

  async function pay(id: number, reference: string) {
    if (!window.confirm(`Mark settlement ${reference} as paid? This confirms the seller payout was completed.`)) return;
    setBusy(`pay-${id}`); setError(null); setNotice(null);
    try {
      const paid = await commissionsApi.paySettlement(id, "Paid by admin");
      setNotice(`Settlement ${paid.reference} marked paid. Related commission records are now settled.`);
      await load();
    } catch (e) {
      setError(apiErrorMessage(e, "Failed to mark settlement as paid."));
    } finally {
      setBusy("");
    }
  }

  if (loading) return <LoadingPanel label="Loading commissions and settlements..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Marketplace finance"
        title="Commissions & settlements"
        description="Track platform commission per sold item, see how much each seller is owed, create a settlement batch, then mark it paid after the payout is made."
      />

      {error && <ErrorPanel message={error} onRetry={() => { setError(null); setLoading(true); load().catch((e) => setError(apiErrorMessage(e))).finally(() => setLoading(false)); }} />}
      {notice && <Notice tone="success" title="Updated" onDismiss={() => setNotice(null)}>{notice}</Notice>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Ready to settle" value={summary?.ready_count ?? 0} hint={moneyBuckets(summary?.ready_by_currency ?? [])} tone="sky" />
        <StatCard label="Awaiting payout" value={summary?.awaiting_count ?? 0} hint={moneyBuckets(summary?.awaiting_by_currency ?? [])} tone="amber" />
        <StatCard label="Settled (paid out)" value={summary?.settled_count ?? 0} hint={moneyBuckets(summary?.settled_by_currency ?? [])} tone="emerald" />
        <StatCard label="Refunded" value={summary?.refunded_count ?? 0} hint="Commission reversed because payment/order was refunded" tone="rose" />
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Create settlement</h2>
            <p className="mt-1 text-sm text-slate-500">Pick a seller, review their pending amount, then create a settlement batch. Mark it paid only after money is sent to the seller.</p>
          </div>
          <div className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">
            <span className="font-semibold">Flow:</span> Ready to settle ? Create settlement ? Pending payment ? Mark paid
          </div>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,420px)_1fr]">
          <label className="block text-sm font-medium text-slate-700">
            Seller
            <select className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm" value={sellerId} onChange={(e) => setSellerId(e.target.value)}>
              <option value="">Select a seller...</option>
              {sellers.map((s) => (
                <option key={s.id} value={s.user.id}>{sellerLabel(s)}</option>
              ))}
            </select>
          </label>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            {!selectedSeller ? (
              <p className="text-sm text-slate-500">Choose a seller to see pending commission and create a settlement.</p>
            ) : (
              <div className="space-y-2 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-slate-900">{selectedSeller.store_name}</span>
                  <span className="text-slate-500">{selectedSeller.user.email}</span>
                  <span className="rounded-md bg-white px-2 py-0.5 text-xs text-slate-500 ring-1 ring-slate-200">seller id #{selectedSeller.user.id}</span>
                </div>
                <p className="text-slate-600">Ready to settle now: <span className="font-semibold text-slate-900">{selectedSummary?.ready_count ?? 0} record(s)</span> ? <span className="font-semibold text-slate-900">{moneyBuckets(selectedSummary?.ready_by_currency ?? [])}</span></p>
                <p className="text-slate-500">Already in a pending settlement: {selectedSummary?.awaiting_count ?? 0} ? Settled: {selectedSummary?.settled_count ?? 0} ? Refunded: {selectedSummary?.refunded_count ?? 0}</p>
                <div className="pt-2">
                  <button
                    type="button"
                    className="inline-flex items-center rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
                    onClick={() => void createSettlement()}
                    disabled={!sellerId || busy === "create" || (selectedSummary?.ready_count ?? 0) === 0}
                  >
                    {busy === "create" ? "Creating settlement..." : "Create settlement for this seller"}
                  </button>
                  {(selectedSummary?.ready_count ?? 0) === 0 && <p className="mt-2 text-xs text-amber-700">No ready-to-settle records for this seller. Records already in a pending settlement must be paid first.</p>}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <div>
            <h2 className="font-medium text-slate-900">Commission records</h2>
            <p className="text-xs text-slate-500">Each line is one sold order item. Gross is the item total; earning is what the seller keeps after commission.</p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            {([["all","All"],["ready","Ready to settle"],["awaiting","Awaiting payout"],["settled","Paid out"],["refunded","Refunded"]] as const).map(([value,label]) => (
              <button key={value} type="button" onClick={() => setRecordFilter(value)} className={`rounded-full px-3 py-1.5 ring-1 ring-inset ${recordFilter===value ? "bg-slate-900 text-white ring-slate-900" : "bg-white text-slate-600 ring-slate-200 hover:bg-slate-50"}`}>{label}</button>
            ))}
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-slate-500"><tr><th className="p-3 text-left font-medium">Order / product</th><th className="p-3 text-left font-medium">Seller</th><th className="p-3 text-left font-medium">Gross</th><th className="p-3 text-left font-medium">Commission</th><th className="p-3 text-left font-medium">Seller earning</th><th className="p-3 text-left font-medium">Status</th><th className="p-3 text-left font-medium">Settlement</th></tr></thead>
            <tbody>
              {filteredRecords.map((r) => (
                <tr key={r.id} className="border-t border-slate-100 align-top">
                  <td className="p-3"><div className="font-medium text-slate-900">{r.order_number}</div><div className="text-xs text-slate-500">{r.product_name}</div></td>
                  <td className="p-3 text-slate-700"><div>{r.seller_name}</div><div className="text-xs text-slate-400">seller id #{r.seller}</div></td>
                  <td className="p-3">{r.currency} {formatMoney(r.gross_amount, r.currency)}</td>
                  <td className="p-3"><div>{r.currency} {formatMoney(r.commission_amount, r.currency)}</div><div className="text-xs text-slate-400">{r.commission_rate}%</div></td>
                  <td className="p-3 font-medium text-slate-900">{r.currency} {formatMoney(r.seller_earning, r.currency)}</td>
                  <td className="p-3">{recordBadge(r.status, !!r.settlement)}</td>
                  <td className="p-3 text-xs text-slate-500">{r.settlement_reference || (r.status === "pending" ? "Not in settlement" : "-")}</td>
                </tr>
              ))}
              {!filteredRecords.length && <tr><td className="p-6 text-slate-500" colSpan={7}>No commission records match this filter.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <div>
            <h2 className="font-medium text-slate-900">Settlements</h2>
            <p className="text-xs text-slate-500">A settlement is a payout batch for one seller. Pending means created but not paid yet; paid means payout completed.</p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            {([["all","All"],["pending","Pending payment"],["paid","Paid"],["cancelled","Cancelled"]] as const).map(([value,label]) => (
              <button key={value} type="button" onClick={() => setSettlementFilter(value)} className={`rounded-full px-3 py-1.5 ring-1 ring-inset ${settlementFilter===value ? "bg-slate-900 text-white ring-slate-900" : "bg-white text-slate-600 ring-slate-200 hover:bg-slate-50"}`}>{label}</button>
            ))}
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-slate-500"><tr><th className="p-3 text-left font-medium">Settlement</th><th className="p-3 text-left font-medium">Seller</th><th className="p-3 text-left font-medium">Gross</th><th className="p-3 text-left font-medium">Commission</th><th className="p-3 text-left font-medium">Seller payout</th><th className="p-3 text-left font-medium">Status</th><th className="p-3 text-left font-medium">Action</th></tr></thead>
            <tbody>
              {filteredSettlements.map((s) => (
                <tr key={s.id} className="border-t border-slate-100 align-top">
                  <td className="p-3"><div className="font-medium text-slate-900">{s.reference}</div><div className="text-xs text-slate-400">{new Date(s.created_at).toLocaleString()}</div></td>
                  <td className="p-3"><div>{s.seller_name}</div><div className="text-xs text-slate-400">seller id #{s.seller}</div></td>
                  <td className="p-3">{s.currency} {formatMoney(s.gross_amount, s.currency)}</td>
                  <td className="p-3">{s.currency} {formatMoney(s.commission_amount, s.currency)}</td>
                  <td className="p-3 font-medium text-slate-900">{s.currency} {formatMoney(s.seller_earning, s.currency)}</td>
                  <td className="p-3">{settlementBadge(s.status)}{s.paid_at && <div className="mt-1 text-xs text-slate-400">Paid {new Date(s.paid_at).toLocaleString()}</div>}</td>
                  <td className="p-3">
                    {s.status === "pending" ? (
                      <button type="button" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-100 disabled:opacity-50" onClick={() => void pay(s.id, s.reference)} disabled={busy === `pay-${s.id}`}>
                        {busy === `pay-${s.id}` ? "Saving..." : "Mark paid"}
                      </button>
                    ) : <span className="text-xs text-slate-400">{s.status === "paid" ? "Payout completed" : "No action"}</span>}
                  </td>
                </tr>
              ))}
              {!filteredSettlements.length && <tr><td className="p-6 text-slate-500" colSpan={7}>No settlements match this filter.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
