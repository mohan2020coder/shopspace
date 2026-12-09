import Link from "next/link";

import type { Product } from "@/lib/types";
import { discountPercent, formatMoney, initials } from "@/lib/format";
import { StockBadge } from "./stock-badge";

export function ProductCard({ product }: { product: Product }) {
  const discount = discountPercent(product.price, product.compare_at_price);
  const image = product.primary_image?.image_url;
  const imageAlt =
    product.primary_image?.alt_text || `${product.name} product image`;

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-lg">
      <Link
        href={`/products/${product.slug}`}
        className="relative block aspect-[4/3] overflow-hidden bg-slate-100"
      >
        {image ? (
          <img
            src={image}
            alt={imageAlt}
            loading="lazy"
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-100 via-white to-brand/10">
            <span className="text-3xl font-black tracking-tight text-slate-300">
              {initials(product.name)}
            </span>
          </div>
        )}
        {discount !== null && (
          <span className="absolute left-3 top-3 rounded-full bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white shadow-sm">
            Save {discount}%
          </span>
        )}
        {product.is_featured && (
          <span className="absolute right-3 top-3 rounded-full bg-slate-900/85 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-white backdrop-blur">
            Featured
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <p className="text-xs font-medium uppercase tracking-wide text-brand">
          {product.brand?.name ?? product.category.name}
        </p>
        <h3 className="mt-1 line-clamp-2 text-sm font-semibold leading-5 text-slate-900">
          <Link href={`/products/${product.slug}`}>{product.name}</Link>
        </h3>
        <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500">
          {product.short_description || product.category.name}
        </p>

        <div className="mt-3 flex flex-wrap items-baseline gap-2">
          <span className="text-base font-bold text-slate-900">
            {formatMoney(product.price, product.currency)}
          </span>
          {product.compare_at_price && discount !== null && (
            <span className="text-xs text-slate-400 line-through">
              {formatMoney(product.compare_at_price, product.currency)}
            </span>
          )}
        </div>

        <div className="mt-auto flex items-center justify-between gap-2 pt-3">
          <StockBadge status={product.stock_status} />
          <span className="truncate text-[11px] text-slate-400">
            {product.seller_email}
          </span>
        </div>
      </div>
    </article>
  );
}
