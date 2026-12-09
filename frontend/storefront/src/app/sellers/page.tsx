import type { Metadata } from "next";
import Link from "next/link";

import { getSellers } from "@/lib/catalog";
import { initials } from "@/lib/format";

export const metadata: Metadata = { title: "Marketplace stores" };

export default async function SellersPage() {
  const sellers = await getSellers();

  return (
    <main className="mx-auto max-w-7xl px-6 py-10">
      <nav className="flex items-center gap-2 text-xs font-medium text-slate-500">
        <Link href="/" className="hover:text-brand">
          Home
        </Link>
        <span>/</span>
        <span className="text-slate-900">Stores</span>
      </nav>

      <div className="mt-4 max-w-2xl">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
          Marketplace stores
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          ShopSphere is made up of independent sellers. Each store has its own
          catalog, story and support contact.
        </p>
      </div>

      {sellers.length > 0 ? (
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {sellers.map((seller) => (
            <Link
              key={seller.id}
              href={`/sellers/${seller.slug}`}
              className="group flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-md"
            >
              <div className="flex items-center gap-3">
                {seller.logo_url ? (
                  <img
                    src={seller.logo_url}
                    alt={`${seller.store_name} logo`}
                    className="h-14 w-14 rounded-2xl object-cover"
                  />
                ) : (
                  <span className="grid h-14 w-14 place-items-center rounded-2xl bg-brand/10 text-lg font-black text-brand">
                    {initials(seller.store_name)}
                  </span>
                )}
                <div className="min-w-0">
                  <p className="truncate font-semibold text-slate-900">
                    {seller.store_name}
                  </p>
                  <p className="text-xs text-slate-500">
                    {seller.products_count}{" "}
                    {seller.products_count === 1 ? "product" : "products"}
                  </p>
                </div>
              </div>

              <p className="mt-4 line-clamp-3 flex-1 text-sm leading-6 text-slate-500">
                {seller.tagline ||
                  seller.description ||
                  "Visit the store to browse its catalog."}
              </p>

              {seller.support_email && (
                <p className="mt-4 truncate text-xs text-slate-400">
                  {seller.support_email}
                </p>
              )}

              <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand">
                Visit store
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  className="h-4 w-4 transition group-hover:translate-x-0.5"
                  aria-hidden="true"
                >
                  <path d="M5 12h14m-6-6 6 6-6 6" strokeLinecap="round" />
                </svg>
              </span>
            </Link>
          ))}
        </div>
      ) : (
        <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
          <h2 className="text-lg font-semibold text-slate-900">
            No stores are live yet
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Approved sellers will appear here as the marketplace grows.
          </p>
        </div>
      )}
    </main>
  );
}
