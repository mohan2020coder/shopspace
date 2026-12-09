import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";

import {
  EmptyState,
  ErrorPanel,
  LoadingPanel,
  Notice,
  PageHeader,
  StatCard,
  StatusBadge,
  inputClass,
  labelText,
  primaryButton,
  secondaryButton,
  smallButton,
  stockLabel,
  stockTone,
} from "../components/ui";
import { apiErrorMessage, inventoryApi } from "../lib/api";
import type { Inventory, StockStatus } from "../lib/types";

type Filter = "all" | StockStatus;
const filters: Filter[] = ["all", "low_stock", "out_of_stock", "backorder", "in_stock"];

export default function InventoryPage() {
  const queryClient = useQueryClient();
  const inventoryQuery = useQuery({ queryKey: ["admin-inventory"], queryFn: inventoryApi.list });

  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Inventory | null>(null);
  const [quantity, setQuantity] = useState("0");
  const [threshold, setThreshold] = useState("5");
  const [trackInventory, setTrackInventory] = useState(true);
  const [allowBackorder, setAllowBackorder] = useState(false);
  const [note, setNote] = useState("");
  const [delta, setDelta] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const rows = inventoryQuery.data ?? [];
  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return rows.filter((item) => {
      if (filter !== "all" && item.stock_status !== filter) return false;
      if (!term) return true;
      return (
        item.product.name.toLowerCase().includes(term) ||
        item.product.sku.toLowerCase().includes(term) ||
        item.product.seller_email.toLowerCase().includes(term)
      );
    });
  }, [rows, filter, search]);

  function openEditor(item: Inventory) {
    setEditing(item);
    setQuantity(String(item.quantity));
    setThreshold(String(item.low_stock_threshold));
    setTrackInventory(item.track_inventory);
    setAllowBackorder(item.allow_backorder);
    setNote("");
    setDelta("");
    setReason("");
    setError(null);
    setNotice(null);
  }
  function closeEditor() { setEditing(null); setError(null); }
  async function refresh() { await queryClient.invalidateQueries({ queryKey: ["admin-inventory"] }); }

  async function handleSave() {
    if (!editing) return;
    const nextQuantity = Number(quantity);
    const nextThreshold = Number(threshold);
    if (!Number.isInteger(nextQuantity) || nextQuantity < 0) { setError("On-hand stock must be a whole number of zero or more."); return; }
    if (!Number.isInteger(nextThreshold) || nextThreshold < 0) { setError("Low-stock threshold must be a whole number of zero or more."); return; }
    setSaving(true); setError(null);
    try {
      await inventoryApi.update(editing.product.slug, { quantity: nextQuantity, low_stock_threshold: nextThreshold, track_inventory: trackInventory, allow_backorder: allowBackorder, note });
      await refresh();
      setNotice(`Stock updated for ${editing.product.name}.`);
      closeEditor();
    } catch (err) { setError(apiErrorMessage(err)); } finally { setSaving(false); }
  }

  async function handleAdjust() {
    if (!editing) return;
    const change = Number(delta);
    if (!Number.isInteger(change) || change === 0) { setError("Enter a non-zero whole number to adjust stock."); return; }
    setSaving(true); setError(null);
    try {
      await inventoryApi.adjust(editing.product.slug, { quantity_delta: change, reason });
      await refresh();
      setNotice(`Adjusted ${editing.product.name} by ${change}.`);
      closeEditor();
    } catch (err) { setError(apiErrorMessage(err)); } finally { setSaving(false); }
  }

  const low = rows.filter((r) => r.stock_status === "low_stock").length;
  const out = rows.filter((r) => r.stock_status === "out_of_stock").length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operations"
        title="Inventory"
        description="Stock across every seller. Replenish, adjust, or investigate low-stock products."
        actions={<button type="button" onClick={() => void inventoryQuery.refetch()} disabled={inventoryQuery.isFetching} className={secondaryButton}>{inventoryQuery.isFetching ? "Refreshing…" : "Refresh"}</button>}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Rows" value={rows.length} hint="Across all sellers" />
        <StatCard label="Units on hand" value={rows.reduce((t, r) => t + r.quantity, 0).toLocaleString("en-IN")} hint={`${rows.reduce((t, r) => t + r.available_quantity, 0).toLocaleString("en-IN")} available`} tone="emerald" />
        <StatCard label="Low stock" value={low} hint="At or below threshold" tone="amber" />
        <StatCard label="Out of stock" value={out} hint="Needs replenishment" tone="rose" />
      </div>

      {notice && <Notice tone="success" title={notice} onDismiss={() => setNotice(null)}>Storefront availability has been recalculated.</Notice>}
      {error && !editing && <Notice tone="error" title="Inventory action failed" onDismiss={() => setError(null)}>{error}</Notice>}

      {editing && (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-6 py-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-base font-bold tracking-tight text-slate-900">{editing.product.name}</h2>
                <StatusBadge tone={stockTone[editing.stock_status]}>{stockLabel(editing.stock_status)}</StatusBadge>
              </div>
              <p className="mt-0.5 font-mono text-xs text-slate-500">{editing.product.sku} · {editing.product.seller_email} · /products/{editing.product.slug}</p>
            </div>
            <button type="button" onClick={closeEditor} aria-label="Close" className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-200 hover:text-slate-700">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" strokeLinecap="round" /></svg>
            </button>
          </div>
          <div className="space-y-6 p-6">
            {error && <Notice tone="error" title="Could not update stock">{error}</Notice>}
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-xl bg-slate-50 px-4 py-3"><p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">On hand</p><p className="mt-1 text-xl font-bold text-slate-900">{editing.quantity}</p></div>
              <div className="rounded-xl bg-slate-50 px-4 py-3"><p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Reserved</p><p className="mt-1 text-xl font-bold text-slate-900">{editing.reserved_quantity}</p></div>
              <div className="rounded-xl bg-brand/5 px-4 py-3"><p className="text-[11px] font-semibold uppercase tracking-wide text-brand/70">Available</p><p className="mt-1 text-xl font-bold text-brand">{editing.available_quantity}</p></div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <label className="block"><span className={labelText}>On-hand stock</span><input type="number" min={0} value={quantity} onChange={(e) => setQuantity(e.target.value)} className={inputClass} /></label>
              <label className="block"><span className={labelText}>Low-stock threshold</span><input type="number" min={0} value={threshold} onChange={(e) => setThreshold(e.target.value)} className={inputClass} /></label>
              <label className="flex items-start gap-3 rounded-xl border border-slate-200 px-4 py-3"><input type="checkbox" checked={trackInventory} onChange={(e) => setTrackInventory(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-brand" /><span><span className="block text-sm font-semibold text-slate-800">Track inventory</span><span className="block text-xs text-slate-500">Decrement on orders</span></span></label>
              <label className="flex items-start gap-3 rounded-xl border border-slate-200 px-4 py-3"><input type="checkbox" checked={allowBackorder} onChange={(e) => setAllowBackorder(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-brand" /><span><span className="block text-sm font-semibold text-slate-800">Allow backorders</span><span className="block text-xs text-slate-500">Sell below zero</span></span></label>
            </div>
            <label className="block"><span className={labelText}>Movement note (optional)</span><input type="text" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Supplier delivery" className={inputClass} /></label>
            <div className="flex flex-wrap gap-3 border-t border-slate-200 pt-5">
              <button type="button" onClick={handleSave} disabled={saving} className={primaryButton}>{saving ? "Saving…" : "Save stock"}</button>
              <button type="button" onClick={closeEditor} disabled={saving} className={secondaryButton}>Cancel</button>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-5">
              <h3 className="text-sm font-bold text-slate-900">Quick adjustment</h3>
              <p className="mt-1 text-xs text-slate-500">Positive adds stock, negative removes it. Reserved units: {editing.reserved_quantity}.</p>
              <div className="mt-4 flex flex-wrap items-end gap-3">
                <label className="block"><span className={labelText}>Change</span><input type="number" value={delta} onChange={(e) => setDelta(e.target.value)} placeholder="-3 or 10" className={inputClass + " w-32"} /></label>
                <label className="block"><span className={labelText}>Reason</span><input type="text" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Damaged units" className={inputClass + " w-64"} /></label>
                <button type="button" onClick={handleAdjust} disabled={saving} className={secondaryButton}>Apply adjustment</button>
              </div>
            </div>
          </div>
        </section>
      )}

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap gap-1.5">
          {filters.map((value) => {
            const count = value === "all" ? rows.length : rows.filter((r) => r.stock_status === value).length;
            return (
              <button key={value} type="button" onClick={() => setFilter(value)} className={"rounded-full px-3 py-1.5 text-xs font-semibold capitalize transition " + (filter === value ? "bg-slate-900 text-white" : "bg-white text-slate-600 ring-1 ring-inset ring-slate-200 hover:bg-slate-50")}>
                {stockLabel(value)} ({count})
              </button>
            );
          })}
        </div>
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search product, SKU, or seller" className="w-full max-w-xs rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm shadow-sm transition placeholder:text-slate-400 focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/10" />
      </div>

      {inventoryQuery.isLoading && <LoadingPanel label="Loading inventory…" />}
      {inventoryQuery.isError && <ErrorPanel message={apiErrorMessage(inventoryQuery.error)} onRetry={() => void inventoryQuery.refetch()} />}

      {inventoryQuery.data && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {visible.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-[11px] uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Product</th>
                    <th className="px-5 py-3 font-semibold">Seller</th>
                    <th className="px-5 py-3 text-right font-semibold">On hand</th>
                    <th className="px-5 py-3 text-right font-semibold">Reserved</th>
                    <th className="px-5 py-3 text-right font-semibold">Available</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visible.map((item) => (
                    <tr key={item.id} className="transition hover:bg-slate-50/70">
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-slate-900">{item.product.name}</div>
                        <div className="mt-0.5 text-xs text-slate-500">{item.product.sku} · {item.product.category}{!item.track_inventory && <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">untracked</span>}</div>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-600">{item.product.seller_email}</td>
                      <td className="px-5 py-3.5 text-right text-slate-700">{item.quantity}</td>
                      <td className="px-5 py-3.5 text-right text-slate-700">{item.reserved_quantity}</td>
                      <td className="px-5 py-3.5 text-right font-bold text-slate-900">{item.available_quantity}</td>
                      <td className="px-5 py-3.5"><StatusBadge tone={stockTone[item.stock_status]}>{stockLabel(item.stock_status)}</StatusBadge></td>
                      <td className="px-5 py-3.5 text-right"><button type="button" onClick={() => openEditor(item)} className={smallButton}>Manage</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-6">
              <EmptyState title="No inventory matches this view" description="Try a different stock status or search term." action={<button type="button" onClick={() => { setSearch(""); setFilter("all"); }} className={secondaryButton}>Clear filters</button>} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
