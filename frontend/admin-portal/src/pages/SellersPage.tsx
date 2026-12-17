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
  initials,
  sellerStatusTone,
  smallButton,
  smallDangerButton,
} from "../components/ui";
import { apiErrorMessage, sellersApi } from "../lib/api";
import type { SellerProfile, SellerStatus } from "../lib/types";

type Filter = "all" | SellerStatus;
const filters: Filter[] = ["all", "pending", "approved", "suspended", "rejected"];

export default function SellersPage() {
  const queryClient = useQueryClient();
  const sellersQuery = useQuery({ queryKey: ["admin-sellers"], queryFn: sellersApi.list });

  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const [pendingSlug, setPendingSlug] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const sellers = sellersQuery.data ?? [];
  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return sellers.filter((seller) => {
      if (filter !== "all" && seller.status !== filter) return false;
      if (!term) return true;
      return (
        seller.store_name.toLowerCase().includes(term) ||
        seller.slug.toLowerCase().includes(term) ||
        seller.user.email.toLowerCase().includes(term)
      );
    });
  }, [sellers, filter, search]);

  async function changeStatus(seller: SellerProfile, status: SellerStatus) {
    setPendingSlug(seller.slug);
    setError(null);
    setNotice(null);
    try {
      const updated = await sellersApi.setStatus(seller.slug, status);
      setNotice(`${updated.store_name} is now ${updated.status}.`);
      await queryClient.invalidateQueries({ queryKey: ["admin-sellers"] });
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setPendingSlug(null);
    }
  }

  const [editingSlug, setEditingSlug] = useState<string | null>(null);
  const [commissionDraft, setCommissionDraft] = useState('');
  function startEditCommission(seller: SellerProfile) { setEditingSlug(seller.slug); setCommissionDraft(seller.commission_rate ?? '10.00'); setError(null); setNotice(null); }
  async function saveCommission(seller: SellerProfile) {
    const trimmed = commissionDraft.trim();
    const num = Number(trimmed);
    if (!trimmed || Number.isNaN(num) || num < 0 || num > 100) { setError('Commission rate must be a number between 0 and 100.'); return; }
    setPendingSlug(seller.slug); setError(null); setNotice(null);
    try {
      const updated = await sellersApi.update(seller.slug, { commission_rate: num.toFixed(2) });
      setNotice(`${updated.store_name} commission rate set to ${updated.commission_rate}%. New paid orders will use this rate.`);
      setEditingSlug(null);
      await queryClient.invalidateQueries({ queryKey: ["admin-sellers"] });
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally { setPendingSlug(null); }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Marketplace"
        title="Sellers"
        description="Review applications, set seller commission %, and manage store access. Commission precedence: product > category > seller > default (10%)."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total" value={sellers.length} hint="All seller profiles" />
        <StatCard label="Pending" value={sellers.filter((s) => s.status === "pending").length} hint="Need review" tone="amber" />
        <StatCard label="Approved" value={sellers.filter((s) => s.status === "approved").length} hint="Live on marketplace" tone="emerald" />
        <StatCard label="Suspended / rejected" value={sellers.filter((s) => s.status === "suspended" || s.status === "rejected").length} hint="No publishing access" tone="rose" />
      </div>

      {error && <Notice tone="error" title="Action failed" onDismiss={() => setError(null)}>{error}</Notice>}
      {notice && <Notice tone="success" title={notice} onDismiss={() => setNotice(null)}>The seller list has been refreshed.</Notice>}

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap gap-1.5">
          {filters.map((value) => {
            const count = value === "all" ? sellers.length : sellers.filter((s) => s.status === value).length;
            return (
              <button
                key={value}
                type="button"
                onClick={() => setFilter(value)}
                className={"rounded-full px-3 py-1.5 text-xs font-semibold capitalize transition " + (filter === value ? "bg-slate-900 text-white" : "bg-white text-slate-600 ring-1 ring-inset ring-slate-200 hover:bg-slate-50")}
              >
                {value} ({count})
              </button>
            );
          })}
        </div>
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search store, slug or email"
          className="w-full max-w-xs rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm shadow-sm transition placeholder:text-slate-400 focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/10"
        />
      </div>

      {sellersQuery.isLoading && <LoadingPanel label="Loading sellers…" />}
      {sellersQuery.isError && <ErrorPanel message={apiErrorMessage(sellersQuery.error)} onRetry={() => void sellersQuery.refetch()} />}

      {sellersQuery.data && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {visible.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-[11px] uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Store</th>
                    <th className="px-5 py-3 font-semibold">Owner</th>
                    <th className="px-5 py-3 font-semibold">Products</th>
                    <th className="px-5 py-3 font-semibold">Commission</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 font-semibold">Approved</th>
                    <th className="px-5 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visible.map((seller) => {
                    const busy = pendingSlug === seller.slug;
                    return (
                      <tr key={seller.id} className="transition hover:bg-slate-50/70">
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand/10 text-xs font-black text-brand">
                              {initials(seller.store_name)}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-slate-900">{seller.store_name}</p>
                              <p className="mt-0.5 font-mono text-[11px] text-slate-400">/sellers/{seller.slug}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-3.5">
                          <p className="text-slate-900">{seller.user.email}</p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {seller.user.first_name || seller.user.last_name
                              ? `${seller.user.first_name} ${seller.user.last_name}`.trim()
                              : "No name"}
                          </p>
                        </td>
                        <td className="px-5 py-3.5 text-slate-700">{seller.products_count}</td>
                        <td className="px-5 py-3.5 text-slate-700">{seller.commission_rate ?? '10.00'}%</td>
                        <td className="px-5 py-3.5">
                          <StatusBadge tone={sellerStatusTone[seller.status]}>{seller.status}</StatusBadge>
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-500">
                          {seller.approved_at ? new Date(seller.approved_at).toLocaleDateString() : "—"}
                        </td>
                                                <td className="whitespace-nowrap px-5 py-3.5 text-right">
                          {editingSlug === seller.slug ? (
                            <span className="inline-flex items-center gap-2 mr-2">
                              <input type="number" min="0" max="100" step="0.01" value={commissionDraft} onChange={(e) => setCommissionDraft(e.target.value)} className="w-24 rounded-lg border border-slate-300 px-2 py-1.5 text-xs" />
                              <button type="button" disabled={busy} onClick={() => void saveCommission(seller)} className={smallButton}>{busy ? "Saving..." : "Save"}</button>
                              <button type="button" disabled={busy} onClick={() => setEditingSlug(null)} className={smallButton}>Cancel</button>
                            </span>
                          ) : (
                            <button type="button" onClick={() => startEditCommission(seller)} className={smallButton + " mr-2"}>Commission</button>
                          )}
                          {seller.status !== "approved" && (
                            <button type="button" disabled={busy} onClick={() => changeStatus(seller, "approved")} className={smallButton + " border-emerald-200 text-emerald-700 hover:bg-emerald-50"}>
                              {busy ? "Saving..." : "Approve"}
                            </button>
                          )}
                          {seller.status === "approved" && (
                            <button type="button" disabled={busy} onClick={() => changeStatus(seller, "suspended")} className={smallDangerButton}>
                              {busy ? "Saving..." : "Suspend"}
                            </button>
                          )}
                          {seller.status === "pending" && (
                            <button type="button" disabled={busy} onClick={() => changeStatus(seller, "rejected")} className={"ml-2 " + smallButton}>
                              Reject
                            </button>
                          )}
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
                title="No sellers match this view"
                description="Try a different status filter or search term."
                action={<button type="button" onClick={() => { setSearch(""); setFilter("all"); }} className={smallButton}>Clear filters</button>}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
