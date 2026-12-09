import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import { useAuth } from "../auth/AuthContext";
import {
  EmptyState,
  ErrorPanel,
  PageHeader,
  StatCard,
  StatusBadge,
  initials,
  sellerStatusTone,
  stockTone,
  primaryButton,
  secondaryButton,
} from "../components/ui";
import { apiErrorMessage, inventoryApi, sellersApi } from "../lib/api";

const STOREFRONT_URL =
  import.meta.env.VITE_STOREFRONT_URL ?? "http://localhost:3000";

function BoxIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" strokeLinejoin="round" />
      <path d="m4 7.5 8 4.5 8-4.5M12 12v9" />
    </svg>
  );
}

function UnitsIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
      <circle cx="7" cy="7" r="1" fill="currentColor" stroke="none" />
      <circle cx="7" cy="12" r="1" fill="currentColor" stroke="none" />
      <circle cx="7" cy="17" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

function AlertIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path
        d="M10.3 4.5 2.8 17.5A2 2 0 0 0 4.5 20.5h15a2 2 0 0 0 1.7-3L13.7 4.5a2 2 0 0 0-3.4 0Z"
        strokeLinejoin="round"
      />
      <path d="M12 9v4.5" strokeLinecap="round" />
      <circle cx="12" cy="16.5" r=".6" fill="currentColor" />
    </svg>
  );
}

function StoreIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path d="M4 9h16v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V9Z" strokeLinejoin="round" />
      <path d="M3 9l1.6-4.4A1 1 0 0 1 5.5 4h13a1 1 0 0 1 .9.6L21 9M9 20v-5h6v5" strokeLinejoin="round" />
    </svg>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const profileQuery = useQuery({
    queryKey: ["seller-profile"],
    queryFn: sellersApi.me,
  });
  const inventoryQuery = useQuery({
    queryKey: ["inventory"],
    queryFn: inventoryApi.list,
  });

  if (!user) return null;

  const profile = profileQuery.data;
  const rows = inventoryQuery.data ?? [];
  const availableUnits = rows.reduce(
    (total, item) => total + item.available_quantity,
    0,
  );
  const lowStock = rows.filter((item) => item.stock_status === "low_stock");
  const outOfStock = rows.filter((item) => item.stock_status === "out_of_stock");
  const attention = [...outOfStock, ...lowStock].slice(0, 5);
  const storefrontUrl = profile
    ? `${STOREFRONT_URL}/sellers/${profile.slug}`
    : STOREFRONT_URL;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Overview"
        title="Seller dashboard"
        description={`Welcome back, ${user.first_name || user.email}. Here is how your store is doing today.`}
        actions={
          <>
            {profile?.status === "approved" && (
              <a
                href={storefrontUrl}
                target="_blank"
                rel="noreferrer"
                className={secondaryButton}
              >
                View storefront
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  className="h-4 w-4"
                  aria-hidden="true"
                >
                  <path d="M7 17 17 7M9 7h8v8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </a>
            )}
            <Link to="/products" className={primaryButton}>
              Manage products
            </Link>
          </>
        }
      />

      {profileQuery.isError && (
        <ErrorPanel
          message={apiErrorMessage(profileQuery.error)}
          onRetry={() => void profileQuery.refetch()}
        />
      )}

      {profileQuery.isLoading && (
        <div className="h-44 animate-pulse rounded-2xl bg-slate-200/70" />
      )}

      {profile && (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-950 shadow-sm">
          <div className="relative px-6 py-7 sm:px-8">
            <div className="pointer-events-none absolute -right-12 -top-16 h-52 w-52 rounded-full bg-brand/25 blur-3xl" />
            <div className="relative flex flex-wrap items-start justify-between gap-6">
              <div className="flex min-w-0 items-start gap-4">
                {profile.logo_url ? (
                  <img
                    src={profile.logo_url}
                    alt={`${profile.store_name} logo`}
                    className="h-16 w-16 shrink-0 rounded-2xl border border-white/10 object-cover"
                  />
                ) : (
                  <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-brand text-xl font-black text-white shadow-lg shadow-brand/30">
                    {initials(profile.store_name)}
                  </span>
                )}
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate text-xl font-bold tracking-tight text-white">
                      {profile.store_name}
                    </h2>
                    <StatusBadge tone={sellerStatusTone[profile.status]}>
                      {profile.status}
                    </StatusBadge>
                  </div>
                  <p className="mt-1 max-w-xl text-sm text-slate-400">
                    {profile.tagline || "Add a tagline to introduce your store."}
                  </p>
                  <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/5 px-2.5 py-1 font-mono text-[11px] text-slate-400 ring-1 ring-inset ring-white/10">
                    /sellers/{profile.slug}
                  </p>
                </div>
              </div>
              <Link
                to="/store"
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                Edit store profile
              </Link>
            </div>
          </div>
        </section>
      )}

      {profile && profile.status !== "approved" && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <p>
            Your store is <strong>{profile.status}</strong>. Product publishing
            stays disabled until the marketplace team approves it.
          </p>
          <Link
            to="/store"
            className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-100"
          >
            Review profile
          </Link>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Products"
          value={profile?.products_count ?? "—"}
          hint="Listings in your catalog"
          tone="brand"
          icon={<BoxIcon />}
        />
        <StatCard
          label="Available units"
          value={
            inventoryQuery.isLoading
              ? "—"
              : availableUnits.toLocaleString("en-IN")
          }
          hint="Sellable right now"
          tone="emerald"
          icon={<UnitsIcon />}
        />
        <StatCard
          label="Low stock"
          value={inventoryQuery.isLoading ? "—" : lowStock.length}
          hint="At or below threshold"
          tone="amber"
          icon={<AlertIcon />}
        />
        <StatCard
          label="Out of stock"
          value={inventoryQuery.isLoading ? "—" : outOfStock.length}
          hint="Needs replenishment"
          tone="rose"
          icon={<AlertIcon />}
        />
      </div>

      {inventoryQuery.isError && (
        <ErrorPanel
          message={apiErrorMessage(inventoryQuery.error)}
          onRetry={() => void inventoryQuery.refetch()}
        />
      )}

      <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold tracking-tight text-slate-900">
                Stock needing attention
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Products that are low or out of stock.
              </p>
            </div>
            <Link
              to="/inventory"
              className="text-sm font-semibold text-brand hover:underline"
            >
              Open inventory
            </Link>
          </div>

          <div className="mt-5">
            {inventoryQuery.isLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 3 }).map((_, index) => (
                  <div
                    key={index}
                    className="h-14 animate-pulse rounded-xl bg-slate-100"
                  />
                ))}
              </div>
            ) : attention.length === 0 ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-5 text-sm text-emerald-800">
                <p className="font-semibold">Stock levels look healthy</p>
                <p className="mt-1 opacity-90">
                  No products are low or out of stock right now.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {attention.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {item.product.name}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {item.available_quantity} available ·{" "}
                        {item.product.sku}
                      </p>
                    </div>
                    <StatusBadge tone={stockTone[item.stock_status]}>
                      {item.stock_status.replaceAll("_", " ")}
                    </StatusBadge>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-bold tracking-tight text-slate-900">
            Quick actions
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Keep your storefront accurate and stocked.
          </p>
          {inventoryQuery.data && inventoryQuery.data.length === 0 ? (
            <div className="mt-5">
              <EmptyState
                title="No products yet"
                description="Create your first listing to start selling on ShopSphere."
                icon={<StoreIcon />}
                action={
                  <Link to="/products" className={primaryButton}>
                    Create a product
                  </Link>
                }
              />
            </div>
          ) : (
            <div className="mt-5 space-y-3">
              <Link
                to="/products"
                className="group flex items-center gap-3 rounded-xl border border-slate-200 p-4 transition hover:border-brand/30 hover:bg-brand/5"
              >
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand/10 text-brand">
                  <BoxIcon />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-slate-900">
                    Add or edit products
                  </span>
                  <span className="block text-xs text-slate-500">
                    Update pricing, photos and descriptions
                  </span>
                </span>
              </Link>
              <Link
                to="/inventory"
                className="group flex items-center gap-3 rounded-xl border border-slate-200 p-4 transition hover:border-brand/30 hover:bg-brand/5"
              >
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
                  <UnitsIcon />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-slate-900">
                    Replenish inventory
                  </span>
                  <span className="block text-xs text-slate-500">
                    Adjust stock and low-stock thresholds
                  </span>
                </span>
              </Link>
              <Link
                to="/store"
                className="group flex items-center gap-3 rounded-xl border border-slate-200 p-4 transition hover:border-brand/30 hover:bg-brand/5"
              >
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-slate-100 text-slate-600">
                  <StoreIcon />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-slate-900">
                    Polish your store profile
                  </span>
                  <span className="block text-xs text-slate-500">
                    Logo, tagline and support details
                  </span>
                </span>
              </Link>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
