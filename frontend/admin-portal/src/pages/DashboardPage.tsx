import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { useAuth } from "../auth/AuthContext";
import { apiErrorMessage, fetchHealth, type HealthPayload } from "../lib/api";

export default function DashboardPage() {
  const { user } = useAuth();
  const [health, setHealth] = useState<HealthPayload | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);

  useEffect(() => {
    fetchHealth()
      .then(setHealth)
      .catch((error: unknown) => setHealthError(apiErrorMessage(error)));
  }, []);

  if (!user) return null;

  const healthy = health?.status === "ok";

  return (
    <div className="mx-auto max-w-4xl px-6 py-10">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-brand">
            ShopSphere · Admin
          </p>
          <h1 className="mt-2 text-3xl font-bold">Admin dashboard</h1>
          <p className="mt-1 text-slate-600">{user.email}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/sellers"
            className="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-dark"
          >
            Manage sellers
          </Link>
          <Link
            to="/inventory"
            className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Manage inventory
          </Link>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
        <span className="rounded-full bg-slate-100 px-3 py-1 capitalize">{user.role}</span>
        <span
          className={
            user.is_email_verified
              ? "rounded-full bg-green-100 px-3 py-1 text-green-700"
              : "rounded-full bg-amber-100 px-3 py-1 text-amber-700"
          }
        >
          {user.is_email_verified ? "Email verified" : "Email not verified"}
        </span>
      </div>

      <section className="mt-8 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold">Backend connectivity</h2>
        {healthError ? (
          <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
            {healthError}
          </p>
        ) : health ? (
          <div className="mt-3 space-y-2">
            <p className={healthy ? "font-medium text-green-700" : "font-medium text-amber-700"}>
              Status: {health.status}
            </p>
            <ul className="space-y-1 text-sm text-slate-700">
              {Object.entries(health.services).map(([name, value]) => (
                <li key={name} className="flex justify-between gap-4">
                  <span className="capitalize">{name}</span>
                  <span className="font-mono">{value}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="mt-3 text-sm text-slate-500">Checking backend…</p>
        )}
      </section>

      <p className="mt-8 text-sm text-slate-500">
        Seller and inventory management are available now. Catalog and order
        tools arrive in later phases.
      </p>
    </div>
  );
}
