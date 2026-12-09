import type { Metadata } from "next";
import Link from "next/link";

import { ProductCard } from "@/components/product-card";
import { ProductFilters } from "@/components/product-filters";
import { getBrands, getCategories, getProducts } from "@/lib/catalog";

export const metadata: Metadata = { title: "Products" };

const PAGE_SIZE = 12;

type SearchParams = Record<string, string | string[] | undefined>;

interface ProductsPageProps {
  searchParams: Promise<SearchParams>;
}

function single(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export default async function ProductsPage({ searchParams }: ProductsPageProps) {
  const params = await searchParams;
  const q = single(params.q).trim();
  const category = single(params.category);
  const brand = single(params.brand);
  const minPrice = single(params.min_price);
  const maxPrice = single(params.max_price);
  const ordering = single(params.ordering) || "-created_at";
  const page = Math.max(1, Number.parseInt(single(params.page), 10) || 1);

  const [products, categories, brands] = await Promise.all([
    getProducts({
      q,
      category,
      brand,
      min_price: minPrice,
      max_price: maxPrice,
      ordering,
      page,
      page_size: PAGE_SIZE,
    }),
    getCategories(),
    getBrands(),
  ]);

  const totalPages = Math.max(1, Math.ceil(products.count / PAGE_SIZE));
  const start = products.count === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const end = Math.min(page * PAGE_SIZE, products.count);

  const selectedCategory = categories.find((item) => item.slug === category);
  const selectedBrand = brands.find((item) => item.slug === brand);

  function pageHref(target: number): string {
    const next = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (key === "page") continue;
      const entry = single(value);
      if (entry) next.set(key, entry);
    }
    if (target > 1) next.set("page", String(target));
    const query = next.toString();
    return query ? `/products?${query}` : "/products";
  }

  const pageNumbers: number[] = [];
  const from = Math.max(1, page - 2);
  const to = Math.min(totalPages, from + 4);
  for (let current = from; current <= to; current += 1) {
    pageNumbers.push(current);
  }

  return (
    <main className="mx-auto max-w-7xl px-6 py-10">
      <nav className="flex items-center gap-2 text-xs font-medium text-slate-500">
        <Link href="/" className="hover:text-brand">
          Home
        </Link>
        <span>/</span>
        <span className="text-slate-900">Products</span>
      </nav>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            {q ? `Results for “${q}”` : "All products"}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {products.count === 0
              ? "No products matched your filters."
              : `Showing ${start}–${end} of ${products.count} products`}
            {selectedCategory ? ` in ${selectedCategory.name}` : ""}
            {selectedBrand ? ` from ${selectedBrand.name}` : ""}.
          </p>
        </div>
        <Link
          href="/sellers"
          className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          Browse stores
        </Link>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <ProductFilters
            categories={categories}
            brands={brands}
            initial={{
              q,
              category,
              brand,
              minPrice,
              maxPrice,
              ordering,
            }}
          />
        </aside>

        <section>
          {products.results.length > 0 ? (
            <>
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {products.results.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>

              {totalPages > 1 && (
                <nav
                  className="mt-10 flex flex-wrap items-center justify-between gap-3"
                  aria-label="Pagination"
                >
                  <p className="text-sm text-slate-500">
                    Page {page} of {totalPages}
                  </p>
                  <div className="flex items-center gap-1.5">
                    {page > 1 ? (
                      <Link
                        href={pageHref(page - 1)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                      >
                        Previous
                      </Link>
                    ) : (
                      <span className="cursor-not-allowed rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-sm font-medium text-slate-400">
                        Previous
                      </span>
                    )}

                    {pageNumbers.map((number) => (
                      <Link
                        key={number}
                        href={pageHref(number)}
                        aria-current={number === page ? "page" : undefined}
                        className={
                          "grid h-9 w-9 place-items-center rounded-lg text-sm font-semibold transition " +
                          (number === page
                            ? "bg-brand text-white"
                            : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50")
                        }
                      >
                        {number}
                      </Link>
                    ))}

                    {page < totalPages ? (
                      <Link
                        href={pageHref(page + 1)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                      >
                        Next
                      </Link>
                    ) : (
                      <span className="cursor-not-allowed rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-sm font-medium text-slate-400">
                        Next
                      </span>
                    )}
                  </div>
                </nav>
              )}
            </>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
              <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-slate-100 text-slate-400">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  className="h-6 w-6"
                  aria-hidden="true"
                >
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" strokeLinecap="round" />
                </svg>
              </span>
              <h2 className="mt-4 text-lg font-semibold text-slate-900">
                Nothing matched those filters
              </h2>
              <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">
                Try removing a filter or searching with a different keyword.
              </p>
              <Link
                href="/products"
                className="mt-5 inline-flex rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-dark"
              >
                Clear all filters
              </Link>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
