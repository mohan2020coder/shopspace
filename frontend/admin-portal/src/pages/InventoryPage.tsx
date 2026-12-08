import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";

import { apiErrorMessage, inventoryApi } from "../lib/api";
import type { Inventory, StockStatus } from "../lib/types";

const stockStyles: Record<StockStatus, string> = {
  in_stock: "bg-green-100 text-green-700",
  low_stock: "bg-amber-100 text-amber-700",
  out_of_stock: "bg-red-100 text-red-700",
  backorder: "bg-sky-100 text-sky-700",
};

type Filter = "all" | StockStatus;

const filters: Filter[] = [
  "all",
  "low_stock",
  "out_of_stock",
  "backorder",
  "in_stock",
];

function label(value: string) {
  return value.replaceAll("_", " ");
}

export default function InventoryPage() {
  const queryClient = useQueryClient();
  const inventoryQuery = useQuery({
    queryKey: ["admin-inventory"],
    queryFn: inventoryApi.list,
  });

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

  function closeEditor() {
    setEditing(null);
    setError(null);
  }

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: ["admin-inventory"] });
  }

  async function handleSave() {
    if (!editing) return;
    const nextQuantity = Number(quantity);
    const nextThreshold = Number(threshold);
    if (!Number.isInteger(nextQuantity) || nextQuantity < 0) {
      setError("On-hand stock must be a whole number of zero or more.");
      return;
    }
    if (!Number.isInteger(nextThreshold) || nextThreshold < 0) {
      setError("Low-stock threshold must be a whole number of zero or more.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await inventoryApi.update(editing.product.slug, {
        quantity: nextQuantity,
        low_stock_threshold: nextThreshold,
        track_inventory: trackInventory,
        allow_backorder: allowBackorder,
        note,
      });
      await refresh();
      setNotice(`Stock updated for ${editing.product.name}.`);
      closeEditor();
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleAdjust() {
    if (!editing) return;
    const change = Number(delta);
    if (!Number.isInteger(change) || change === 0) {
      setError("Enter a non-zero whole number to adjust stock.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await inventoryApi.adjust(editing.product.slug, {
        quantity_delta: change,
        reason,
      });
      await refresh();
      setNotice(`Adjusted ${editing.product.name} by ${change}.`);
      closeEditor();
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Inventory</h1>
          <p className="mt-1 text-slate-600">
            Stock across every seller. Replenish, adjust, or flag products.
          </p>
        </div>
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search product, SKU, or seller"
          className="w-72 rounded-md border border-slate-300 px-3 py-2 text-sm"
        />
      </div>

      <div className="mt-4 flex flex-wrap gap-2 text-xs">
        {filters.map((value) => {
          const count =
            value === "all"
              ? rows.length
              : rows.filter((row) => row.stock_status === value).length;
          return (
            <button
              key={value}
              type="button"
              onClick={() => setFilter(value)}
              className={
                "rounded-full px-3 py-1 font-medium capitalize " +
                (filter === value
                  ? "bg-brand text-white"
                  : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50")
              }
            >
              {label(value)} ({count})
            </button>
          );
        })}
      </div>

      {error && !editing && (
        <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
      {notice && (
        <p className="mt-4 rounded-md bg-green-50 px-3 py-2 text-sm text-green-700">
          {notice}
        </p>
      )}

      {editing && (
        <section className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">{editing.product.name}</h2>
              <p className="text-xs text-slate-500">
                {editing.product.sku} · {editing.product.seller_email} ·
                /products/{editing.product.slug}
              </p>
            </div>
            <button
              type="button"
              onClick={closeEditor}
              className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Close
            </button>
          </div>

          {error && (
            <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}

          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-sm">
              <span className="font-medium text-slate-700">On-hand stock</span>
              <input
                type="number"
                min={0}
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
              />
            </label>
            <label className="text-sm">
              <span className="font-medium text-slate-700">
                Low-stock threshold
              </span>
              <input
                type="number"
                min={0}
                value={threshold}
                onChange={(event) => setThreshold(event.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
              />
            </label>
            <label className="flex items-center gap-2 pt-6 text-sm">
              <input
                type="checkbox"
                checked={trackInventory}
                onChange={(event) => setTrackInventory(event.target.checked)}
              />
              Track inventory
            </label>
            <label className="flex items-center gap-2 pt-6 text-sm">
              <input
                type="checkbox"
                checked={allowBackorder}
                onChange={(event) => setAllowBackorder(event.target.checked)}
              />
              Allow backorders
            </label>
          </div>

          <label className="mt-4 block text-sm">
            <span className="font-medium text-slate-700">
              Movement note (optional)
            </span>
            <input
              type="text"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="e.g. Supplier delivery"
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
            />
          </label>

          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-dark disabled:opacity-60"
            >
              {saving ? "Saving…" : "Save stock"}
            </button>
          </div>

          <div className="mt-6 border-t border-slate-200 pt-5">
            <h3 className="text-sm font-semibold text-slate-800">
              Quick adjustment
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Positive adds stock, negative removes it. Reserved units:{" "}
              {editing.reserved_quantity}.
            </p>
            <div className="mt-3 flex flex-wrap items-end gap-3">
              <label className="text-sm">
                <span className="font-medium text-slate-700">Change</span>
                <input
                  type="number"
                  value={delta}
                  onChange={(event) => setDelta(event.target.value)}
                  placeholder="-3 or 10"
                  className="mt-1 w-32 rounded-md border border-slate-300 px-3 py-2"
                />
              </label>
              <label className="text-sm">
                <span className="font-medium text-slate-700">Reason</span>
                <input
                  type="text"
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  placeholder="Damaged units"
                  className="mt-1 w-64 rounded-md border border-slate-300 px-3 py-2"
                />
              </label>
              <button
                type="button"
                onClick={handleAdjust}
                disabled={saving}
                className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                Apply adjustment
              </button>
            </div>
          </div>
        </section>
      )}

      {inventoryQuery.isLoading && (
        <p className="mt-8 text-sm text-slate-500">Loading inventory…</p>
      )}

      {inventoryQuery.isError && (
        <p className="mt-8 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {apiErrorMessage(inventoryQuery.error)}
        </p>
      )}

      {inventoryQuery.data && (
        <div className="mt-8 overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Seller</th>
                <th className="px-4 py-3 text-right">On hand</th>
                <th className="px-4 py-3 text-right">Reserved</th>
                <th className="px-4 py-3 text-right">Available</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visible.map((item) => (
                <tr key={item.id}>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">
                      {item.product.name}
                    </div>
                    <div className="text-xs text-slate-500">
                      {item.product.sku} · {item.product.category}
                      {!item.track_inventory && (
                        <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                          untracked
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {item.product.seller_email}
                  </td>
                  <td className="px-4 py-3 text-right">{item.quantity}</td>
                  <td className="px-4 py-3 text-right">
                    {item.reserved_quantity}
                  </td>
                  <td className="px-4 py-3 text-right font-medium">
                    {item.available_quantity}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={
                        "rounded-full px-2.5 py-1 text-xs font-medium capitalize " +
                        stockStyles[item.stock_status]
                      }
                    >
                      {label(item.stock_status)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => openEditor(item)}
                      className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Manage
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {visible.length === 0 && (
            <p className="px-4 py-10 text-center text-sm text-slate-500">
              No inventory matches this filter.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
