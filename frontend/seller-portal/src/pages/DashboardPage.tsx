import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import { useAuth } from "../auth/AuthContext";
import { apiErrorMessage, sellersApi } from "../lib/api";

const statusStyles: Record<string, string> = {
  approved: "bg-green-100 text-green-700",
  pending: "bg-amber-100 text-amber-700",
  suspended: "bg-red-100 text-red-700",
  rejected: "bg-slate-200 text-slate-700",
};

export default function DashboardPage() {
  const { user } = useAuth();
  const profileQuery = useQuery({
    queryKey: ["seller-profile"],
    queryFn: sellersApi.me,
  });

  if (!user) return null;

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <p className="text-sm font-semibold uppercase tracking-wide text-brand">
        ShopSphere · Seller
      </p>
      <h1 className="mt-2 text-3xl font-bold">Seller dashboard</h1>
      <p className="mt-1 text-slate-600">{user.email}</p>

      {profileQuery.isLoading && (
        <p className="mt-8 text-sm text-slate-500">Loading store…</p>
      )}

      {profileQuery.isError && (
        <p className="mt-8 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {apiErrorMessage(profileQuery.error)}
        </p>
      )}

      {profileQuery.data && (
        <>
          <section className="mt-8 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold">
                  {profileQuery.data.store_name}
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  {profileQuery.data.tagline || "No tagline yet."}
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  /sellers/{profileQuery.data.slug}
                </p>
              </div>
              <span
                className={
                  "rounded-full px-3 py-1 text-sm font-medium capitalize " +
                  (statusStyles[profileQuery.data.status] ??
                    "bg-slate-100 text-slate-700")
                }
              >
                {profileQuery.data.status}
              </span>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-3">
              <div className="rounded-lg bg-slate-50 p-4">
                <p className="text-xs uppercase tracking-wide text-slate-500">
                  Products
                </p>
                <p className="mt-1 text-2xl font-semibold">
                  {profileQuery.data.products_count}
                </p>
              </div>
              <div className="rounded-lg bg-slate-50 p-4">
                <p className="text-xs uppercase tracking-wide text-slate-500">
                  Store status
                </p>
                <p className="mt-1 text-lg font-semibold capitalize">
                  {profileQuery.data.status}
                </p>
              </div>
              <div className="rounded-lg bg-slate-50 p-4">
                <p className="text-xs uppercase tracking-wide text-slate-500">
                  Support email
                </p>
                <p className="mt-1 truncate text-sm font-medium">
                  {profileQuery.data.support_email || "—"}
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                to="/products"
                className="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-dark"
              >
                Manage products
              </Link>
              <Link
                to="/inventory"
                className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Manage inventory
              </Link>
              <Link
                to="/store"
                className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Edit store profile
              </Link>
            </div>
          </section>

          {profileQuery.data.status !== "approved" && (
            <p className="mt-6 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">
              Your store is not approved yet, so product management is
              disabled. Contact the marketplace team.
            </p>
          )}
        </>
      )}
    </div>
  );
}
