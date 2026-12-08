"use client";

import { useEffect, useState } from "react";

type HealthPayload = {
  status: string;
  services: Record<string, string>;
};

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

export default function HomePage() {
  const [health, setHealth] = useState<HealthPayload | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    fetch(`${API_BASE_URL}/api/health/`)
      .then(async (response) => {
        const data = (await response.json()) as HealthPayload;
        if (!active) return;
        setHealth(data);
        if (!response.ok) setError(`API returned HTTP ${response.status}`);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Unknown error");
      });

    return () => {
      active = false;
    };
  }, []);

  const healthy = health?.status === "ok";

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center gap-8 px-6 py-16">
      <header>
        <p className="text-sm font-semibold uppercase tracking-wide text-brand">
          ShopSphere
        </p>
        <h1 className="mt-2 text-4xl font-bold tracking-tight">
          Storefront is running
        </h1>
        <p className="mt-3 text-slate-600">
          Phase 0 foundation: Next.js talks to the Django health endpoint.
        </p>
      </header>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold">Backend connectivity</h2>
        {error ? (
          <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        ) : health ? (
          <div className="mt-3 space-y-2">
            <p
              className={
                healthy
                  ? "font-medium text-green-700"
                  : "font-medium text-amber-700"
              }
            >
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
    </main>
  );
}
