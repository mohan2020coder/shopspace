"use client";

import Link from "next/link";
import { useState } from "react";

import { StockBadge } from "@/components/stock-badge";
import { apiErrorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useCommerce } from "@/lib/commerce-context";
import { formatMoney, initials } from "@/lib/format";
import type { Product, WishlistItem } from "@/lib/types";

export default function WishlistPage() {
  const { user, loading: authLoading } = useAuth();
  const {
    wishlist,
    loading,
    error,
    addToCart,
    toggleWishlist,
  } = useCommerce();
  const [pending, setPending] = useState<string | null>(null);
  const [message, setMessage] = useState<{
    text: string;
    error?: boolean;
  } | null>(null);

  async function addItem(product: Product) {
    setMessage(null);
    setPending(`cart-${product.id}`);
    try {
      await addToCart(product.slug);
      setMessage({ text: `${product.name} was added to your cart.` });
    } catch (err) {
      setMessage({
        text: apiErrorMessage(err, "Could not add this item."),
        error: true,
      });
    } finally {
      setPending(null);
    }
  }

  async function removeItem(item: WishlistItem) {
    setMessage(null);
    setPending(`remove-${item.id}`);
    try {
      await toggleWishlist(item.product);
    } catch (err) {
      setMessage({
        text: apiErrorMessage(err, "Could not remove this item."),
        error: true,
      });
    } finally {
      setPending(null);
    }
  }

  if (authLoading) {
    return (
      <main className="mx-auto max-w-6xl px-6 py-12">
        <p className="text-sm text-slate-500">Loading your wishlist…</p>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="mx-auto max-w-lg px-6 py-16 text-center">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-rose-50 text-rose-600">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            className="h-7 w-7"
            aria-hidden="true"
          >
            <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1L12 21l7.7-7.6 1.1-1a5.5 5.5 0 0 0 0-7.8Z" />
          </svg>
        </div>
        <h1 className="mt-5 text-2xl font-bold tracking-tight text-slate-900">
          Sign in to see your wishlist
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          Save products you are considering and come back to them later.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link
            href="/login?next=/wishlist"
            className="rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-dark"
          >
            Sign in
          </Link>
          <Link
            href="/products"
            className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            Browse products
          </Link>
        </div>
      </main>
    );
  }

  if (loading && wishlist.length === 0) {
    return (
      <main className="mx-auto max-w-6xl px-6 py-12">
        <div className="h-8 w-40 animate-pulse rounded-lg bg-slate-100" />
        <div className="mt-6 grid gap-4">
          {[0, 1, 2].map((row) => (
            <div
              key={row}
              className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-rose-600">
            Saved for later
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
            Wishlist
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {wishlist.length} saved product{wishlist.length === 1 ? "" : "s"}
          </p>
        </div>
        <Link
          href="/products"
          className="text-sm font-semibold text-brand hover:underline"
        >
          Continue shopping
        </Link>
      </div>

      {(message || error) && (
        <p
          className={
            "mt-5 rounded-xl px-4 py-3 text-sm " +
            (message?.error || error
              ? "bg-rose-50 text-rose-700"
              : "bg-emerald-50 text-emerald-700")
          }
        >
          {message?.text ?? error}
        </p>
      )}

      {wishlist.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <h2 className="text-lg font-bold text-slate-900">
            Nothing saved yet
          </h2>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-500">
            Use the heart on any product to keep it here for later.
          </p>
          <Link
            href="/products"
            className="mt-5 inline-flex rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-dark"
          >
            Discover products
          </Link>
        </div>
      ) : (
        <div className="mt-6 space-y-3">
          {wishlist.map((item) => {
            const product = item.product;
            const image = product.primary_image?.image_url;
            const soldOut = product.stock_status === "out_of_stock";
            const busy = pending !== null;

            return (
              <article
                key={item.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className="flex flex-col gap-4 sm:flex-row">
                  <Link
                    href={`/products/${product.slug}`}
                    className="grid h-28 w-full shrink-0 place-items-center overflow-hidden rounded-xl bg-slate-100 sm:w-28"
                  >
                    {image ? (
                      <img
                        src={image}
                        alt={
                          product.primary_image?.alt_text ||
                          `${product.name} product image`
                        }
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="text-xl font-black text-slate-300">
                        {initials(product.name)}
                      </span>
                    )}
                  </Link>

                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-brand">
                          {product.brand?.name ?? product.category.name}
                        </p>
                        <h2 className="mt-0.5 line-clamp-2 font-semibold text-slate-900">
                          <Link
                            href={`/products/${product.slug}`}
                            className="hover:underline"
                          >
                            {product.name}
                          </Link>
                        </h2>
                        <p className="mt-1 truncate text-xs text-slate-500">
                          Sold by {product.seller_email}
                        </p>
                        <div className="mt-2">
                          <StockBadge status={product.stock_status} />
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-lg font-bold text-slate-900">
                          {formatMoney(
                            product.effective_price ?? product.price,
                            product.currency,
                          )}
                        </p>
                        {Number(product.discount_amount) > 0 && (
                          <p className="text-xs text-slate-400 line-through">
                            {formatMoney(product.price, product.currency)}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => addItem(product)}
                        disabled={soldOut || busy}
                        className="rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-dark disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
                      >
                        {pending === `cart-${product.id}`
                          ? "Adding…"
                          : soldOut
                            ? "Out of stock"
                            : "Add to cart"}
                      </button>
                      <Link
                        href={`/products/${product.slug}`}
                        className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                      >
                        View product
                      </Link>
                      <button
                        type="button"
                        onClick={() => removeItem(item)}
                        disabled={busy}
                        className="ml-auto text-xs font-semibold text-slate-500 transition hover:text-rose-600 disabled:opacity-50"
                      >
                        {pending === `remove-${item.id}`
                          ? "Removing…"
                          : "Remove"}
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
