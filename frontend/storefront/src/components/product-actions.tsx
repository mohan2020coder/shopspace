"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { apiErrorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useCommerce } from "@/lib/commerce-context";
import type { Product } from "@/lib/types";

export function ProductActions({ product }: { product: Product }) {
  const { user } = useAuth();
  const {
    cart,
    addToCart,
    isWishlisted,
    toggleWishlist,
  } = useCommerce();
  const router = useRouter();
  const [quantity, setQuantity] = useState(1);
  const [pending, setPending] = useState<"cart" | "wishlist" | null>(null);
  const [notice, setNotice] = useState<{
    text: string;
    error?: boolean;
  } | null>(null);

  const saved = isWishlisted(product.slug);
  const soldOut = product.stock_status === "out_of_stock";
  const limitedStock =
    product.stock_status !== "backorder" && product.available_quantity > 0;
  const maxQuantity = limitedStock
    ? Math.min(product.available_quantity, 99)
    : 99;

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 3000);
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
      await addToCart(product.slug, quantity);
      setNotice({ text: "Added to your cart." });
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
        text: nowSaved ? "Saved to your wishlist." : "Removed from your wishlist.",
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
    <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex h-11 items-center rounded-xl border border-slate-200 bg-slate-50">
          <button
            type="button"
            onClick={() => setQuantity((value) => Math.max(1, value - 1))}
            disabled={quantity <= 1 || pending !== null}
            className="grid h-11 w-10 place-items-center rounded-l-xl text-lg font-semibold text-slate-500 transition hover:bg-white hover:text-slate-900 disabled:opacity-40"
            aria-label="Decrease quantity"
          >
            −
          </button>
          <span className="w-10 text-center text-sm font-semibold text-slate-900">
            {quantity}
          </span>
          <button
            type="button"
            onClick={() =>
              setQuantity((value) => Math.min(maxQuantity, value + 1))
            }
            disabled={quantity >= maxQuantity || pending !== null}
            className="grid h-11 w-10 place-items-center rounded-r-xl text-lg font-semibold text-slate-500 transition hover:bg-white hover:text-slate-900 disabled:opacity-40"
            aria-label="Increase quantity"
          >
            +
          </button>
        </div>

        <button
          type="button"
          onClick={handleAdd}
          disabled={soldOut || pending !== null}
          className="h-11 flex-1 rounded-xl bg-brand px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-dark disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
        >
          {pending === "cart"
            ? "Adding…"
            : soldOut
              ? "Out of stock"
              : "Add to cart"}
        </button>

        <button
          type="button"
          onClick={handleWishlist}
          disabled={pending !== null}
          aria-pressed={saved}
          className={
            "inline-flex h-11 items-center gap-2 rounded-xl border px-4 text-sm font-semibold transition disabled:opacity-50 " +
            (saved
              ? "border-rose-200 bg-rose-50 text-rose-600"
              : "border-slate-300 text-slate-700 hover:bg-slate-50")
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
          {saved ? "Saved" : "Wishlist"}
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        {notice ? (
          <p
            className={
              "font-medium " +
              (notice.error ? "text-rose-600" : "text-emerald-600")
            }
          >
            {notice.text}
          </p>
        ) : (
          <p className="text-slate-500">
            {soldOut
              ? "This item is unavailable right now."
              : limitedStock
                ? `Add up to ${maxQuantity} units from current stock.`
                : "Stock is reserved while items are in your cart."}
          </p>
        )}
        <Link
          href="/cart"
          className="font-semibold text-brand hover:underline"
        >
          View cart{cart?.item_count ? ` (${cart.item_count})` : ""}
        </Link>
      </div>
    </div>
  );
}
