import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { apiErrorMessage, sellersApi } from "../lib/api";
import type { SellerProfile, SellerStatus } from "../lib/types";

const statusStyles: Record<SellerStatus, string> = {
  approved: "bg-green-100 text-green-700",
  pending: "bg-amber-100 text-amber-700",
  suspended: "bg-red-100 text-red-700",
  rejected: "bg-slate-200 text-slate-700",
};

type Filter = "all" | SellerStatus;

const filters: Filter[] = ["all", "pending", "approved", "suspended", "rejected"];

export default function SellersPage() {
  const queryClient = useQueryClient();
  const sellersQuery = useQuery({
    queryKey: ["admin-sellers"],
    queryFn: sellersApi.list,
  });

  const [filter, setFilter] = useState<Filter>("all");
  const [pendingSlug, setPendingSlug] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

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

  const sellers = sellersQuery.data ?? [];
  const visible =
    filter === "all" ? sellers : sellers.filter((s) => s.status === filter);

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Sellers</h1>
          <p className="mt-1 text-slate-600">
            Review applications and manage store access.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          {filters.map((value) => {
            const count =
              value === "all"
                ? sellers.length
                : sellers.filter((s) => s.status === value).length;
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
                {value} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
      {notice && (
        <p className="mt-4 rounded-md bg-green-50 px-3 py-2 text-sm text-green-700">
          {notice}
        </p>
      )}

      {sellersQuery.isLoading && (
        <p className="mt-8 text-sm text-slate-500">Loading sellers…</p>
      )}

      {sellersQuery.isError && (
        <p className="mt-8 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {apiErrorMessage(sellersQuery.error)}
        </p>
      )}

      {sellersQuery.data && (
        <div className="mt-8 overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Store</th>
                <th className="px-4 py-3">Owner</th>
                <th className="px-4 py-3">Products</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Approved</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visible.map((seller) => {
                const busy = pendingSlug === seller.slug;
                return (
                  <tr key={seller.id}>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">
                        {seller.store_name}
                      </div>
                      <div className="text-xs text-slate-500">
                        /sellers/{seller.slug}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-slate-900">
                        {seller.user.email}
                      </div>
                      <div className="text-xs capitalize text-slate-500">
                        {seller.user.first_name || seller.user.last_name
                          ? `${seller.user.first_name} ${seller.user.last_name}`.trim()
                          : "No name"}
                      </div>
                    </td>
                    <td className="px-4 py-3">{seller.products_count}</td>
                    <td className="px-4 py-3">
                      <span
                        className={
                          "rounded-full px-2.5 py-1 text-xs font-medium capitalize " +
                          statusStyles[seller.status]
                        }
                      >
                        {seller.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {seller.approved_at
                        ? new Date(seller.approved_at).toLocaleDateString()
                        : "—"}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {seller.status !== "approved" && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => changeStatus(seller, "approved")}
                          className="rounded-md border border-green-200 px-2.5 py-1 text-xs font-medium text-green-700 hover:bg-green-50 disabled:opacity-60"
                        >
                          Approve
                        </button>
                      )}
                      {seller.status === "approved" && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => changeStatus(seller, "suspended")}
                          className="rounded-md border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-60"
                        >
                          Suspend
                        </button>
                      )}
                      {seller.status === "pending" && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => changeStatus(seller, "rejected")}
                          className="ml-2 rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                        >
                          Reject
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {visible.length === 0 && (
            <p className="px-4 py-10 text-center text-sm text-slate-500">
              No sellers match this filter.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
