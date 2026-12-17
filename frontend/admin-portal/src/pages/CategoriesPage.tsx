import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";

import { ErrorPanel, LoadingPanel, Notice, PageHeader, StatCard, StatusBadge, smallButton } from "../components/ui";
import { apiErrorMessage, categoriesApi } from "../lib/api";

export default function CategoriesPage() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin-categories"], queryFn: categoriesApi.list });
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (q.data ?? []).filter((c) => !term || c.name.toLowerCase().includes(term) || c.slug.toLowerCase().includes(term));
  }, [q.data, search]);

  function startEdit(slug: string, current: string | null) {
    setEditing(slug);
    setDraft(current ?? "");
    setError(null); setNotice(null);
  }

  async function save(slug: string, name: string, valueOverride?: string) {
    const trimmed = (valueOverride ?? draft).trim();
    if (trimmed !== "") {
      const num = Number(trimmed);
      if (Number.isNaN(num) || num < 0 || num > 100) { setError("Commission must be a number between 0 and 100."); return; }
    }
    setBusy(slug); setError(null); setNotice(null);
    try {
      await categoriesApi.update(slug, { commission_rate: trimmed === "" ? null : Number(trimmed).toFixed(2) });
      await qc.invalidateQueries({ queryKey: ["admin-categories"] });
      setNotice(trimmed === "" ? `${name} now uses seller/default commission.` : `${name} commission set to ${Number(trimmed).toFixed(2)}%.`);
      setEditing(null);
    } catch (e) { setError(apiErrorMessage(e)); } finally { setBusy(null); }
  }

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Catalog" title="Categories" description="Set category commission overrides. Precedence: product commission > category commission > seller commission > default 10%. Admin controls this." />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Categories" value={q.data?.length ?? 0} hint="All categories" />
        <StatCard label="With override" value={(q.data ?? []).filter((c) => c.commission_rate !== null).length} hint="Category-specific commission" tone="amber" />
        <StatCard label="Using default/seller" value={(q.data ?? []).filter((c) => c.commission_rate === null).length} hint="No category override" tone="slate" />
      </div>
      {error && <Notice tone="error" title="Action failed" onDismiss={() => setError(null)}>{error}</Notice>}
      {notice && <Notice tone="success" title={notice} onDismiss={() => setNotice(null)}>Saved.</Notice>}
      <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search categories" className="w-full max-w-xs rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm shadow-sm" />
      {q.isLoading && <LoadingPanel label="Loading categories..." />}
      {q.isError && <ErrorPanel message={apiErrorMessage(q.error)} onRetry={() => void q.refetch()} />}
      {q.data && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-[11px] uppercase tracking-wide text-slate-500">
                <tr><th className="px-5 py-3 font-semibold">Category</th><th className="px-5 py-3 font-semibold">Parent</th><th className="px-5 py-3 font-semibold">Commission</th><th className="px-5 py-3 font-semibold">Active</th><th className="px-5 py-3 text-right font-semibold">Action</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((c) => {
                  const isEditing = editing === c.slug;
                  return (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5"><div className="font-semibold text-slate-900">{c.name}</div><div className="text-xs text-slate-400 font-mono">/{c.slug}</div></td>
                    <td className="px-5 py-3.5 text-slate-600">{c.parent?.name ?? "?"}</td>
                    <td className="px-5 py-3.5">
                      {isEditing ? (
                        <div className="flex items-center gap-2">
                          <input type="number" min="0" max="100" step="0.01" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="e.g. 7.50" className="w-28 rounded-lg border border-slate-300 px-2 py-1.5 text-sm" />
                          <span className="text-xs text-slate-500">%</span>
                        </div>
                      ) : c.commission_rate ? <span className="font-medium text-slate-900">{c.commission_rate}%</span> : <span className="text-slate-400">Default / seller</span>}
                    </td>
                    <td className="px-5 py-3.5"><StatusBadge tone={c.is_active ? "emerald" : "slate"}>{c.is_active ? "active" : "inactive"}</StatusBadge></td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      {isEditing ? (
                        <>
                          <button type="button" disabled={busy===c.slug} onClick={() => void save(c.slug, c.name)} className={smallButton}>{busy===c.slug ? "Saving..." : "Save"}</button>
                          <button type="button" disabled={busy===c.slug} onClick={() => { setDraft(""); void save(c.slug, c.name, ""); }} className={smallButton + " ml-2"}>Use default</button>
                          <button type="button" disabled={busy===c.slug} onClick={() => setEditing(null)} className={smallButton + " ml-2"}>Cancel</button>
                        </>
                      ) : (
                        <button type="button" onClick={() => startEdit(c.slug, c.commission_rate)} className={smallButton}>Edit commission</button>
                      )}
                    </td>
                  </tr>
                );})}
                {!rows.length && <tr><td className="px-5 py-8 text-slate-500" colSpan={5}>No categories found.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
