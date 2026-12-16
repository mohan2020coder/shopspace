import { useEffect, useState } from "react";
import { apiErrorMessage, returnsApi } from "../lib/api";
import type { ReturnRequest } from "../lib/types";

const NEXT: Record<string, string[]> = {
  requested: ["approved", "rejected", "cancelled"],
  approved: ["received", "rejected", "cancelled"],
  received: ["refunded", "rejected"],
  rejected: [],
  refunded: [],
  cancelled: [],
};

export default function ReturnsPage() {
  const [items, setItems] = useState<ReturnRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<number | null>(null);

  async function load() {
    setLoading(true); setError(null);
    try { const res = await returnsApi.list(); setItems(res.results); }
    catch (e) { setError(apiErrorMessage(e, "Could not load returns.")); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);

  async function setStatus(id: number, status: string) {
    const admin_note = window.prompt("Admin note (optional)", "") ?? "";
    if (admin_note === null) return;
    setBusy(id); setError(null);
    try { await returnsApi.setStatus(id, { status, admin_note }); await load(); }
    catch (e) { setError(apiErrorMessage(e, "Could not update return.")); }
    finally { setBusy(null); }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Returns</h1>
        <p className="mt-1 text-sm text-slate-500">Review customer return requests and mark refunds.</p>
      </div>
      {error && <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr><th className="px-4 py-3">Order</th><th className="px-4 py-3">Customer</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Reason</th><th className="px-4 py-3">Refund</th><th className="px-4 py-3">Action</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? <tr><td className="px-4 py-6 text-slate-500" colSpan={6}>Loading...</td></tr> :
               items.length === 0 ? <tr><td className="px-4 py-6 text-slate-500" colSpan={6}>No return requests.</td></tr> :
               items.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 font-mono text-xs">{r.order_number}</td>
                  <td className="px-4 py-3"><div className="font-medium text-slate-900">{r.customer_name}</div><div className="text-xs text-slate-500">{r.customer_email}</div></td>
                  <td className="px-4 py-3 capitalize">{r.status}</td>
                  <td className="px-4 py-3"><div>{r.reason}</div>{r.details && <div className="text-xs text-slate-500">{r.details}</div>}{r.admin_note && <div className="text-xs text-slate-400">Note: {r.admin_note}</div>}</td>
                  <td className="px-4 py-3">{r.currency} {r.refund_amount}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-2">
                      {(NEXT[r.status] || []).map((s) => (
                        <button key={s} disabled={busy===r.id} onClick={()=>void setStatus(r.id,s)} className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">{s}</button>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
