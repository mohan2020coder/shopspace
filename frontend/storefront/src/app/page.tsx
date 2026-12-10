import Link from "next/link";

import { ProductCard } from "@/components/product-card";
import {
  getCategories,
  getFeaturedProducts,
  getProducts,
  getSellers,
} from "@/lib/catalog";
import { formatMoney, initials } from "@/lib/format";

export default async function HomePage() {
  const [featured, catalog, categories, sellers] = await Promise.all([
    getFeaturedProducts(8),
    getProducts({ page_size: 1 }),
    getCategories(),
    getSellers(),
  ]);

  const products =
    featured.results.length > 0
      ? featured.results
      : (await getProducts({ page_size: 8, ordering: "-created_at" })).results;

  const roots = categories.filter((category) => !category.parent);
  const topCategories = (roots.length > 0 ? roots : categories).slice(0, 6);
  const heroProduct = products[0];
  const topSellers = sellers.slice(0, 3);

  const stats = [
    { value: catalog.count, label: "Products" },
    { value: sellers.length, label: "Independent stores" },
    { value: categories.length, label: "Categories" },
  ];

  return (
    <main>
      <section className="relative overflow-hidden bg-slate-900">
        <div className="pointer-events-none absolute -left-32 top-0 h-96 w-96 rounded-full bg-brand/30 blur-3xl" />
        <div className="pointer-events-none absolute -right-20 bottom-0 h-80 w-80 rounded-full bg-sky-400/20 blur-3xl" />

        <div className="relative mx-auto grid max-w-7xl gap-12 px-6 py-16 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:py-24">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-sky-100">
              Multi-vendor marketplace
            </span>
            <h1 className="text-balance mt-5 max-w-xl text-4xl font-black leading-tight tracking-tight text-white sm:text-5xl">
              Independent stores. One place to discover them.
            </h1>
            <p className="mt-5 max-w-lg text-base leading-7 text-slate-300">
              Browse a catalog that grows with every seller on ShopSphere. See
              real stock, compare prices and meet the people behind the stores.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/products"
                className="rounded-xl bg-white px-5 py-3 text-sm font-semibold text-slate-900 shadow-sm transition hover:bg-slate-100"
              >
                Shop the catalog
              </Link>
              <Link
                href="/sellers"
                className="rounded-xl border border-white/20 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                Browse stores
              </Link>
            </div>

            <dl className="mt-10 grid max-w-lg grid-cols-3 gap-4 border-t border-white/10 pt-6">
              {stats.map((stat) => (
                <div key={stat.label}>
                  <dt className="text-xs uppercase tracking-wide text-slate-400">
                    {stat.label}
                  </dt>
                  <dd className="mt-1 text-2xl font-bold text-white">
                    {stat.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          {heroProduct && (
            <Link
              href={`/products/${heroProduct.slug}`}
              className="group relative mx-auto w-full max-w-md"
            >
              <div className="absolute -inset-4 rounded-[2rem] bg-white/5 blur-xl transition group-hover:bg-white/10" />
              <div className="relative overflow-hidden rounded-3xl border border-white/15 bg-white shadow-2xl">
                <div className="aspect-[4/3] overflow-hidden bg-slate-100">
                  {heroProduct.primary_image ? (
                    <img
                      src={heroProduct.primary_image.image_url}
                      alt={
                        heroProduct.primary_image.alt_text || heroProduct.name
                      }
                      className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center bg-gradient-to-br from-slate-100 to-brand/10">
                      <span className="text-5xl font-black text-slate-300">
                        {initials(heroProduct.name)}
                      </span>
                    </div>
                  )}
                </div>
                <div className="p-5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-brand">
                    {heroProduct.is_featured ? "Featured product" : "Just added"}
                  </p>
                  <h2 className="mt-1 text-lg font-bold text-slate-900">
                    {heroProduct.name}
                  </h2>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="text-xl font-black text-slate-900">
                      {formatMoney(
                        heroProduct.effective_price ?? heroProduct.price,
                        heroProduct.currency,
                      )}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                      {heroProduct.category.name}
                    </span>
                  </div>
                </div>
              </div>
            </Link>
          )}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-14">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">
              Shop by category
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Start broad, then filter down to exactly what you need.
            </p>
          </div>
          <Link
            href="/products"
            className="text-sm font-semibold text-brand hover:underline"
          >
            View all products
          </Link>
        </div>

        {topCategories.length > 0 ? (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {topCategories.map((category) => (
              <Link
                key={category.id}
                href={`/products?category=${category.slug}`}
                className="group flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-md"
              >
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-brand/10 text-base font-black text-brand">
                  {initials(category.name)}
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-semibold text-slate-900">
                    {category.name}
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-slate-500">
                    {category.description || "Explore this category"}
                  </span>
                </span>
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  className="ml-auto h-4 w-4 shrink-0 text-slate-300 transition group-hover:text-brand"
                  aria-hidden="true"
                >
                  <path d="M5 12h14m-6-6 6 6-6 6" strokeLinecap="round" />
                </svg>
              </Link>
            ))}
          </div>
        ) : (
          <p className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-sm text-slate-500">
            Categories will appear here once the marketplace team adds them.
          </p>
        )}
      </section>

      <section className="border-y border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-6 py-14">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                Featured products
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Hand-picked listings from across the marketplace.
              </p>
            </div>
            <Link
              href="/products?featured=true"
              className="text-sm font-semibold text-brand hover:underline"
            >
              See all featured
            </Link>
          </div>

          {products.length > 0 ? (
            <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {products.slice(0, 8).map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          ) : (
            <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-10 text-center">
              <p className="text-sm font-medium text-slate-700">
                No products yet
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Once sellers publish their listings they will show up here.
              </p>
            </div>
          )}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-14">
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            {
              title: "Real stock signals",
              body: "Listings show live availability, low-stock warnings and backorder status.",
            },
            {
              title: "Seller-owned stores",
              body: "Every listing is tied to a store you can visit, with its own story and contact details.",
            },
            {
              title: "Transparent pricing",
              body: "Compare prices and discounts directly, with no hidden marketplace markup.",
            },
          ].map((item) => (
            <div
              key={item.title}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  className="h-5 w-5"
                  aria-hidden="true"
                >
                  <path d="m5 13 4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
              <h3 className="mt-4 font-semibold text-slate-900">{item.title}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-500">{item.body}</p>
            </div>
          ))}
        </div>
      </section>

      {topSellers.length > 0 && (
        <section className="border-t border-slate-200 bg-white">
          <div className="mx-auto max-w-7xl px-6 py-14">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                  Meet the stores
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Independent sellers building their own corner of ShopSphere.
                </p>
              </div>
              <Link
                href="/sellers"
                className="text-sm font-semibold text-brand hover:underline"
              >
                All stores
              </Link>
            </div>

            <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {topSellers.map((seller) => (
                <Link
                  key={seller.id}
                  href={`/sellers/${seller.slug}`}
                  className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-md"
                >
                  <div className="flex items-center gap-3">
                    {seller.logo_url ? (
                      <img
                        src={seller.logo_url}
                        alt={`${seller.store_name} logo`}
                        className="h-12 w-12 rounded-xl object-cover"
                      />
                    ) : (
                      <span className="grid h-12 w-12 place-items-center rounded-xl bg-brand/10 font-black text-brand">
                        {initials(seller.store_name)}
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900">
                        {seller.store_name}
                      </p>
                      <p className="text-xs text-slate-500">
                        {seller.products_count} products
                      </p>
                    </div>
                  </div>
                  <p className="mt-4 line-clamp-2 text-sm leading-6 text-slate-500">
                    {seller.tagline || seller.description || "Visit the store to see its catalog."}
                  </p>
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
          </div>
        </section>
      )}

      <section className="mx-auto max-w-7xl px-6 py-16">
        <div className="overflow-hidden rounded-3xl bg-gradient-to-r from-brand to-sky-500 px-8 py-10 text-white shadow-xl sm:px-12">
          <div className="flex flex-wrap items-center justify-between gap-6">
            <div>
              <h2 className="text-2xl font-bold tracking-tight">
                Ready to explore?
              </h2>
              <p className="mt-2 max-w-xl text-sm text-sky-50">
                Search the full catalog by category, brand and price. Every
                listing links back to the store that sells it.
              </p>
            </div>
            <Link
              href="/products"
              className="rounded-xl bg-white px-5 py-3 text-sm font-semibold text-brand shadow-sm transition hover:bg-sky-50"
            >
              Browse products
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
