import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ProductActions } from "@/components/product-actions";
import { ProductCard } from "@/components/product-card";
import { ProductGallery } from "@/components/product-gallery";
import { ProductReviews } from "@/components/product-reviews";
import { StockBadge } from "@/components/stock-badge";
import { getProduct, getProducts } from "@/lib/catalog";
import { discountPercent, formatMoney, initials } from "@/lib/format";

interface ProductPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) return { title: "Product not found" };
  return {
    title: product.name,
    description:
      product.short_description ||
      product.description ||
      `Buy ${product.name} on ShopSphere.`,
  };
}

export default async function ProductDetailPage({ params }: ProductPageProps) {
  const { slug } = await params;
  const product = await getProduct(slug);

  if (!product) notFound();

  const related = await getProducts({
    category: product.category.slug,
    ordering: "-created_at",
    page_size: 5,
  });

  const relatedProducts = related.results
    .filter((item) => item.id !== product.id)
    .slice(0, 4);

  const images = product.images?.length
    ? product.images
    : product.primary_image
      ? [product.primary_image]
      : [];

  const promotionDiscount =
    product.discount_percent > 0 ? product.discount_percent : null;
  const compareDiscount = discountPercent(
    product.price,
    product.compare_at_price,
  );
  const discount = promotionDiscount ?? compareDiscount;
  const hasPromotion = Number(product.discount_amount) > 0;
  const currentPrice = product.effective_price ?? product.price;
  const originalPrice = hasPromotion
    ? product.price
    : product.compare_at_price;
  const storeName = product.seller?.store_name || product.seller_email;
  const storeHref = product.seller?.store_slug
    ? `/sellers/${product.seller.store_slug}`
    : "/sellers";
  const availabilityNote =
    product.stock_status === "low_stock"
      ? `Only ${product.available_quantity} left in stock.`
      : product.stock_status === "out_of_stock"
        ? "This product is currently out of stock."
        : product.stock_status === "backorder"
          ? "Available on backorder — the seller will restock soon."
          : `${product.available_quantity} units available from the seller.`;

  return (
    <main className="mx-auto max-w-7xl px-6 py-10">
      <nav className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
        <Link href="/" className="hover:text-brand">
          Home
        </Link>
        <span>/</span>
        <Link href="/products" className="hover:text-brand">
          Products
        </Link>
        <span>/</span>
        <Link
          href={`/products?category=${product.category.slug}`}
          className="hover:text-brand"
        >
          {product.category.name}
        </Link>
        <span>/</span>
        <span className="truncate text-slate-900">{product.name}</span>
      </nav>

      <div className="mt-6 grid gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14">
        <ProductGallery images={images} name={product.name} />

        <div className="lg:py-2">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wide">
            <Link
              href={`/products?category=${product.category.slug}`}
              className="text-brand hover:underline"
            >
              {product.category.name}
            </Link>
            {product.brand && (
              <>
                <span className="text-slate-300">•</span>
                <Link
                  href={`/products?brand=${product.brand.slug}`}
                  className="text-slate-500 hover:text-brand"
                >
                  {product.brand.name}
                </Link>
              </>
            )}
          </div>

          <h1 className="mt-3 text-3xl font-bold leading-tight tracking-tight text-slate-900 sm:text-4xl">
            {product.name}
          </h1>

          {product.short_description && (
            <p className="mt-3 text-base leading-7 text-slate-600">
              {product.short_description}
            </p>
          )}

          <div className="mt-6 flex flex-wrap items-end gap-3">
            <span className="text-3xl font-black tracking-tight text-slate-900">
              {formatMoney(currentPrice, product.currency)}
            </span>
            {originalPrice && discount !== null && (
              <>
                <span className="pb-1 text-lg text-slate-400 line-through">
                  {formatMoney(originalPrice, product.currency)}
                </span>
                <span className="mb-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 ring-1 ring-inset ring-emerald-200">
                  {discount}% off
                </span>
              </>
            )}
          </div>

          {product.promotion && (
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700 ring-1 ring-inset ring-rose-200">
              Deal: {product.promotion.name}
            </p>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <StockBadge status={product.stock_status} />
            <span className="text-sm text-slate-500">{availabilityNote}</span>
          </div>

          <ProductActions product={product} />

          <div className="mt-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-3">
              {product.seller?.store_slug ? (
                <Link
                  href={storeHref}
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand/10 font-black text-brand"
                >
                  {initials(storeName)}
                </Link>
              ) : (
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand/10 font-black text-brand">
                  {initials(storeName)}
                </span>
              )}
              <div className="min-w-0">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                  Sold by
                </p>
                <p className="truncate font-semibold text-slate-900">
                  {storeName}
                </p>
                <p className="truncate text-xs text-slate-500">
                  {product.seller_email}
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              <Link
                href={storeHref}
                className="rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-dark"
              >
                Visit store
              </Link>
              <Link
                href={`/products?category=${product.category.slug}`}
                className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                More in {product.category.name}
              </Link>
            </div>
          </div>

          <dl className="mt-6 grid grid-cols-2 gap-4 rounded-2xl bg-white p-5 text-sm shadow-sm ring-1 ring-slate-200">
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-400">
                SKU
              </dt>
              <dd className="mt-1 font-mono text-xs text-slate-700">
                {product.sku}
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-400">
                Category
              </dt>
              <dd className="mt-1 text-slate-700">{product.category.name}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-400">
                Brand
              </dt>
              <dd className="mt-1 text-slate-700">
                {product.brand?.name ?? "Unbranded"}
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-400">
                Availability
              </dt>
              <dd className="mt-1 text-slate-700">
                {product.available_quantity} available
              </dd>
            </div>
          </dl>
        </div>
      </div>

      {(product.description || product.short_description) && (
        <section className="mt-14 grid gap-8 border-t border-slate-200 pt-10 lg:grid-cols-[0.35fr_0.65fr]">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900">
              About this product
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              Details provided by {storeName}. Stock and pricing update live from
              the seller&apos;s inventory.
            </p>
          </div>
          <div className="space-y-4 text-sm leading-7 text-slate-600">
            {product.description ? (
              product.description
                .split(/\n{2,}/)
                .filter(Boolean)
                .map((paragraph, index) => <p key={index}>{paragraph}</p>)
            ) : (
              <p>{product.short_description}</p>
            )}
          </div>
        </section>
      )}

      <ProductReviews productSlug={product.slug} />

      {relatedProducts.length > 0 && (
        <section className="mt-14 border-t border-slate-200 pt-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-slate-900">
                More in {product.category.name}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Other listings from the same category.
              </p>
            </div>
            <Link
              href={`/products?category=${product.category.slug}`}
              className="text-sm font-semibold text-brand hover:underline"
            >
              View category
            </Link>
          </div>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {relatedProducts.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
