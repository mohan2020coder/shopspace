import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ProductCard } from "@/components/product-card";
import { getSeller, getSellerProducts } from "@/lib/catalog";
import { initials } from "@/lib/format";

interface SellerPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: SellerPageProps): Promise<Metadata> {
  const { slug } = await params;
  const seller = await getSeller(slug);
  if (!seller) return { title: "Store not found" };
  return {
    title: seller.store_name,
    description:
      seller.tagline ||
      seller.description ||
      `${seller.store_name} on ShopSphere.`,
  };
}

export default async function SellerStorePage({ params }: SellerPageProps) {
  const { slug } = await params;
  const seller = await getSeller(slug);
  if (!seller) notFound();

  const products = await getSellerProducts(seller.user.id, 100);

  return (
    <main className="mx-auto max-w-7xl px-6 py-10">
      <nav className="flex items-center gap-2 text-xs font-medium text-slate-500">
        <Link href="/" className="hover:text-brand">
          Home
        </Link>
        <span>/</span>
        <Link href="/sellers" className="hover:text-brand">
          Stores
        </Link>
        <span>/</span>
        <span className="text-slate-900">{seller.store_name}</span>
      </nav>

      <section className="mt-5 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="h-28 bg-gradient-to-r from-brand via-sky-500 to-cyan-400" />
        <div className="px-6 pb-6 sm:px-8">
          <div className="-mt-10 flex flex-wrap items-end gap-5">
            {seller.logo_url ? (
              <img
                src={seller.logo_url}
                alt={`${seller.store_name} logo`}
                className="h-24 w-24 rounded-2xl border-4 border-white object-cover shadow-md"
              />
            ) : (
              <span className="grid h-24 w-24 place-items-center rounded-2xl border-4 border-white bg-brand/10 text-2xl font-black text-brand shadow-md">
                {initials(seller.store_name)}
              </span>
            )}
            <div className="min-w-0 flex-1 pb-1">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                {seller.store_name}
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                {seller.tagline || "Independent seller on ShopSphere"}
              </p>
            </div>
            <div className="flex gap-2 pb-1">
              <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">
                {seller.products_count}{" "}
                {seller.products_count === 1 ? "product" : "products"}
              </span>
              {seller.status === "approved" && (
                <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
                  Approved store
                </span>
              )}
            </div>
          </div>

          {seller.description && (
            <p className="mt-6 max-w-3xl text-sm leading-7 text-slate-600">
              {seller.description}
            </p>
          )}

          {(seller.support_email || seller.phone) && (
            <div className="mt-5 flex flex-wrap gap-4 text-sm text-slate-500">
              {seller.support_email && (
                <a
                  href={`mailto:${seller.support_email}`}
                  className="inline-flex items-center gap-2 hover:text-brand"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    className="h-4 w-4"
                    aria-hidden="true"
                  >
                    <rect x="3" y="5" width="18" height="14" rx="2" />
                    <path d="m3 7 9 6 9-6" strokeLinecap="round" />
                  </svg>
                  {seller.support_email}
                </a>
              )}
              {seller.phone && (
                <a
                  href={`tel:${seller.phone}`}
                  className="inline-flex items-center gap-2 hover:text-brand"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    className="h-4 w-4"
                    aria-hidden="true"
                  >
                    <path
                      d="M5 4h4l2 5-2.5 1.5a12 12 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z"
                      strokeLinejoin="round"
                    />
                  </svg>
                  {seller.phone}
                </a>
              )}
            </div>
          )}
        </div>
      </section>

      <section className="mt-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900">
              Products from this store
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Live listings from {seller.store_name}.
            </p>
          </div>
          <Link
            href={`/products?q=${encodeURIComponent(seller.store_name)}`}
            className="text-sm font-semibold text-brand hover:underline"
          >
            Search the catalog
          </Link>
        </div>

        {products.results.length > 0 ? (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {products.results.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        ) : (
          <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
            <h3 className="text-base font-semibold text-slate-900">
              This store has no live products yet
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Check back soon or browse other stores.
            </p>
            <Link
              href="/products"
              className="mt-5 inline-flex rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-dark"
            >
              Browse all products
            </Link>
          </div>
        )}
      </section>
    </main>
  );
}
