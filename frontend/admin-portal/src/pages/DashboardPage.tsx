import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import { useAuth } from "../auth/AuthContext";
import {
  ErrorPanel,
  PageHeader,
  StatCard,
  StatusBadge,
  primaryButton,
  secondaryButton,
} from "../components/ui";
import { apiErrorMessage, fetchHealth, inventoryApi, sellersApi } from "../lib/api";

function StoreIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5" aria-hidden="true">
      <path d="M4 9h16v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V9Z" strokeLinejoin="round" />
      <path d="M3 9l1.6-4.4A1 1 0 0 1 5.5 4h13a1 1 0 0 1 .9.6L21 9M9 20v-5h6v5" strokeLinejoin="round" />
    </svg>
  );
}

function AlertIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5" aria-hidden="true">
      <path d="M10.3 4.5 2.8 17.5A2 2 0 0 0 4.5 20.5h15a2 2 0 0 0 1.7-3L13.7 4.5a2 2 0 0 0-3.4 0Z" strokeLinejoin="round" />
      <path d="M12 9v4.5" strokeLinecap="round" />
      <circle cx="12" cy="16.5" r=".6" fill="currentColor" />
    </svg>
  );
}

function UnitsIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5" aria-hidden="true">
      <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
      <circle cx="7" cy="7" r="1" fill="currentColor" stroke="none" />
      <circle cx="7" cy="12" r="1" fill="currentColor" stroke="none" />
      <circle cx="7" cy="17" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const healthQuery = useQuery({ queryKey: ["health"], queryFn: fetchHealth });
  const sellersQuery = useQuery({ queryKey: ["admin-sellers"], queryFn: sellersApi.list });
  const inventoryQuery = useQuery({ queryKey: ["admin-inventory"], queryFn: inventoryApi.list });

  if (!user) return null;

  const sellers = sellersQuery.data ?? [];
  const rows = inventoryQuery.data ?? [];
  const pending = sellers.filter((s) => s.status === "pending");
  const approved = sellers.filter((s) => s.status === "approved");
  const lowStock = rows.filter((r) => r.stock_status === "low_stock" || r.stock_status === "out_of_stock");
  const healthy = healthQuery.data?.status === "ok";

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Overview"
        title="Admin dashboard"
        description={`Signed in as ${user.email}. Monitor marketplace health and act on what needs attention.`}
        actions={
          <>
            <Link to="/inventory" className={secondaryButton}>View inventory</Link>
            <Link to="/sellers" className={primaryButton}>Review sellers</Link>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total sellers" value={sellersQuery.isLoading ? "—" : sellers.length} hint={`${approved.length} approved`} tone="brand" icon={<StoreIcon />} />
        <StatCard label="Pending approval" value={sellersQuery.isLoading ? "—" : pending.length} hint="Waiting for review" tone="amber" icon={<StoreIcon />} />
        <StatCard label="Stock alerts" value={inventoryQuery.isLoading ? "—" : lowStock.length} hint="Low or out of stock" tone="rose" icon={<AlertIcon />} />
        <StatCard label="Inventory rows" value={inventoryQuery.isLoading ? "—" : rows.length} hint="Across all sellers" tone="emerald" icon={<UnitsIcon />} />
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold tracking-tight text-slate-900">Sellers needing review</h2>
              <p className="mt-1 text-sm text-slate-500">Pending applications should be approved or rejected.</p>
            </div>
            <Link to="/sellers" className="text-sm font-semibold text-brand hover:underline">Manage sellers</Link>
          </div>
          <div className="mt-5">
            {sellersQuery.isLoading ? (
              <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-14 animate-pulse rounded-xl bg-slate-100" />)}</div>
            ) : sellersQuery.isError ? (
              <ErrorPanel message={apiErrorMessage(sellersQuery.error)} onRetry={() => void sellersQuery.refetch()} />
            ) : pending.length === 0 ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-5 text-sm text-emerald-800">
                <p className="font-semibold">No pending sellers</p>
                <p className="mt-1 opacity-90">All seller applications have been handled.</p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {pending.slice(0, 5).map((seller) => (
                  <li key={seller.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">{seller.store_name}</p>
                      <p className="mt-0.5 text-xs text-slate-500">{seller.user.email}</p>
                    </div>
                    <StatusBadge tone="amber">pending</StatusBadge>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold tracking-tight text-slate-900">Platform health</h2>
              <p className="mt-1 text-sm text-slate-500">Live status from the API health endpoint.</p>
            </div>
            {healthQuery.data && (
              <StatusBadge tone={healthy ? "emerald" : "amber"}>{healthQuery.data.status}</StatusBadge>
            )}
          </div>
          <div className="mt-5">
            {healthQuery.isLoading && <p className="text-sm text-slate-500">Checking backend…</p>}
            {healthQuery.isError && <ErrorPanel message={apiErrorMessage(healthQuery.error)} onRetry={() => void healthQuery.refetch()} />}
            {healthQuery.data && (
              <ul className="space-y-2">
                {Object.entries(healthQuery.data.services).map(([name, value]) => (
                  <li key={name} className="flex items-center justify-between gap-4 rounded-xl bg-slate-50 px-4 py-3 text-sm">
                    <span className="font-medium capitalize text-slate-700">{name}</span>
                    <span className="font-mono text-xs text-slate-500">{value}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs leading-5 text-slate-500">
            Admin tools available now: catalog curation, seller approvals, and inventory oversight. Order tools arrive in a later phase.
          </div>
        </section>
      </div>
    </div>
  );
}
