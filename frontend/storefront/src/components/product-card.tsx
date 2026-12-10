"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { apiErrorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useCommerce } from "@/lib/commerce-context";
import type { Product } from "@/lib/types";
import { discountPercent, formatMoney, initials } from "@/lib/format";
import { StockBadge } from "./stock-badge";

export function ProductCard({ product }: { product: Product }) {
  const { user } = useAuth();
  const { addToCart, isWishlisted, toggleWishlist } = useCommerce();
  const router = useRouter();
  const [pending, setPending] = useState<"cart" | "wishlist" | null>(null);
  const [notice, setNotice] = useState<{
    text: string;
    error?: boolean;
  } | null>(null);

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
  const image = product.primary_image?.image_url;
  const imageAlt =
    product.primary_image?.alt_text || `${product.name} product image`;
  const saved = isWishlisted(product.slug);
  const soldOut = product.stock_status === "out_of_stock";

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 2600);
    return () => window.clearTimeout(timer);
  }, [notice]);

  async function handleAdd() {
    setNotice(null);
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(`/products/${product.slug}`)}`);
      return;
    }
    setPending("cart");
    try {
      await addToCart(product.slug);
      setNotice({ text: "Added to cart" });
    } catch (error) {
      setNotice({
        text: apiErrorMessage(error, "Could not add this item."),
        error: true,
      });
    } finally {
      setPending(null);
    }
  }

  async function handleWishlist() {
    setNotice(null);
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(`/products/${product.slug}`)}`);
      return;
    }
    setPending("wishlist");
    try {
      const nowSaved = await toggleWishlist(product);
      setNotice({
        text: nowSaved ? "Saved to wishlist" : "Removed from wishlist",
      });
    } catch (error) {
      setNotice({
        text: apiErrorMessage(error, "Could not update your wishlist."),
        error: true,
      });
    } finally {
      setPending(null);
    }
  }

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
            {formatMoney(currentPrice, product.currency)}
          </span>
          {originalPrice && discount !== null && (
            <span className="text-xs text-slate-400 line-through">
              {formatMoney(originalPrice, product.currency)}
            </span>
          )}
        </div>

        {product.promotion && (
          <p className="mt-1 text-[11px] font-semibold text-emerald-600">
            {product.promotion.name}
          </p>
        )}

        <div className="mt-auto pt-3">
          <div className="flex items-center justify-between gap-2">
            <StockBadge status={product.stock_status} />
            <span className="truncate text-[11px] text-slate-400">
              {product.seller_email}
            </span>
          </div>

          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={handleAdd}
              disabled={soldOut || pending !== null}
              className="flex-1 rounded-xl bg-brand px-3 py-2 text-xs font-semibold text-white transition hover:bg-brand-dark disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
            >
              {pending === "cart" ? "Adding…" : soldOut ? "Out of stock" : "Add to cart"}
            </button>
            <button
              type="button"
              onClick={handleWishlist}
              disabled={pending !== null}
              aria-label={saved ? "Remove from wishlist" : "Save to wishlist"}
              aria-pressed={saved}
              className={
                "grid h-9 w-9 shrink-0 place-items-center rounded-xl border transition disabled:opacity-50 " +
                (saved
                  ? "border-rose-200 bg-rose-50 text-rose-600"
                  : "border-slate-200 text-slate-500 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900")
              }
            >
              <svg
                viewBox="0 0 24 24"
                fill={saved ? "currentColor" : "none"}
                stroke="currentColor"
                strokeWidth="1.8"
                className="h-4 w-4"
                aria-hidden="true"
              >
                <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1L12 21l7.7-7.6 1.1-1a5.5 5.5 0 0 0 0-7.8Z" />
              </svg>
            </button>
          </div>

          {notice && (
            <p
              className={
                "mt-2 text-[11px] font-medium " +
                (notice.error ? "text-rose-600" : "text-emerald-600")
              }
            >
              {notice.text}
            </p>
          )}
        </div>
      </div>
    </article>
  );
}
