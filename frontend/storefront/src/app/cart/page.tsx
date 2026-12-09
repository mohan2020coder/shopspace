"use client";

import Link from "next/link";
import { useState } from "react";

import { StockBadge } from "@/components/stock-badge";
import { apiErrorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useCommerce } from "@/lib/commerce-context";
import { formatMoney, initials } from "@/lib/format";
import type { CartLine } from "@/lib/types";

export default function CartPage() {
  const { user, loading: authLoading } = useAuth();
  const {
    cart,
    loading,
    error,
    updateQuantity,
    removeItem,
    clearCart,
  } = useCommerce();
  const [pending, setPending] = useState<string | null>(null);
  const [message, setMessage] = useState<{
    text: string;
    error?: boolean;
  } | null>(null);

  async function changeQuantity(line: CartLine, quantity: number) {
    if (quantity < 1) return;
    setMessage(null);
    setPending(`quantity-${line.id}`);
    try {
      await updateQuantity(line.id, quantity);
    } catch (err) {
      setMessage({
        text: apiErrorMessage(err, "Could not update this item."),
        error: true,
      });
    } finally {
      setPending(null);
    }
  }

  async function remove(line: CartLine) {
    setMessage(null);
    setPending(`remove-${line.id}`);
    try {
      await removeItem(line.id);
    } catch (err) {
      setMessage({
        text: apiErrorMessage(err, "Could not remove this item."),
        error: true,
      });
    } finally {
      setPending(null);
    }
  }

  async function clear() {
    if (!window.confirm("Remove every item from your cart?")) return;
    setMessage(null);
    setPending("clear");
    try {
      await clearCart();
    } catch (err) {
      setMessage({
        text: apiErrorMessage(err, "Could not clear your cart."),
        error: true,
      });
    } finally {
      setPending(null);
    }
  }

  if (authLoading) {
    return (
      <main className="mx-auto max-w-6xl px-6 py-12">
        <p className="text-sm text-slate-500">Loading your cart…</p>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="mx-auto max-w-lg px-6 py-16 text-center">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-brand/10 text-brand">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            className="h-7 w-7"
            aria-hidden="true"
          >
            <path d="M3 4h2l2.2 10.2a2 2 0 0 0 2 1.6h7.9a2 2 0 0 0 2-1.6L21 7H6" />
            <circle cx="10" cy="20" r="1.4" />
            <circle cx="18" cy="20" r="1.4" />
          </svg>
        </div>
        <h1 className="mt-5 text-2xl font-bold tracking-tight text-slate-900">
          Sign in to see your cart
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          Items you add are saved to your account and stock is reserved while
          they wait in your cart.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link
            href="/login?next=/cart"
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

  if (loading && !cart) {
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

  const lines = cart?.items ?? [];

  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-brand">
            Your bag
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
            Shopping cart
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {cart?.distinct_item_count ?? 0} product
            {(cart?.distinct_item_count ?? 0) === 1 ? "" : "s"} ·{" "}
            {cart?.item_count ?? 0} item
            {(cart?.item_count ?? 0) === 1 ? "" : "s"}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/products"
            className="text-sm font-semibold text-brand hover:underline"
          >
            Continue shopping
          </Link>
          {lines.length > 0 && (
            <button
              type="button"
              onClick={clear}
              disabled={pending !== null}
              className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
            >
              {pending === "clear" ? "Clearing…" : "Clear cart"}
            </button>
          )}
        </div>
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

      {lines.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <h2 className="text-lg font-bold text-slate-900">Your cart is empty</h2>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-500">
            Find something you like and it will appear here, with its stock held
            for you.
          </p>
          <Link
            href="/products"
            className="mt-5 inline-flex rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-dark"
          >
            Browse products
          </Link>
        </div>
      ) : (
        <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="space-y-3">
            {lines.map((line) => {
              const product = line.product;
              const image = product.primary_image?.image_url;
              const soldOut = product.stock_status === "out_of_stock";
              const busy = pending !== null;

              return (
                <article
                  key={line.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <div className="flex gap-4">
                    <Link
                      href={`/products/${product.slug}`}
                      className="grid h-24 w-24 shrink-0 place-items-center overflow-hidden rounded-xl bg-slate-100"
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
                        <span className="text-lg font-black text-slate-300">
                          {initials(product.name)}
                        </span>
                      )}
                    </Link>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-start justify-between gap-2">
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
                          <p className="font-bold text-slate-900">
                            {formatMoney(line.line_total, product.currency)}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {formatMoney(product.price, product.currency)} each
                          </p>
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex h-9 items-center rounded-xl border border-slate-200 bg-slate-50">
                          <button
                            type="button"
                            onClick={() =>
                              changeQuantity(line, line.quantity - 1)
                            }
                            disabled={busy || line.quantity <= 1}
                            className="grid h-9 w-9 place-items-center rounded-l-xl text-slate-500 transition hover:bg-white hover:text-slate-900 disabled:opacity-40"
                            aria-label={`Decrease quantity for ${product.name}`}
                          >
                            −
                          </button>
                          <span className="w-9 text-center text-sm font-semibold text-slate-900">
                            {pending === `quantity-${line.id}`
                              ? "…"
                              : line.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              changeQuantity(line, line.quantity + 1)
                            }
                            disabled={busy || line.quantity >= 99 || soldOut}
                            className="grid h-9 w-9 place-items-center rounded-r-xl text-slate-500 transition hover:bg-white hover:text-slate-900 disabled:opacity-40"
                            aria-label={`Increase quantity for ${product.name}`}
                          >
                            +
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => remove(line)}
                          disabled={busy}
                          className="text-xs font-semibold text-slate-500 transition hover:text-rose-600 disabled:opacity-50"
                        >
                          {pending === `remove-${line.id}`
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

          <aside className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:sticky lg:top-24">
            <h2 className="text-lg font-bold tracking-tight text-slate-900">
              Order summary
            </h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-500">Items</dt>
                <dd className="font-semibold text-slate-900">
                  {cart?.item_count ?? 0}
                </dd>
              </div>
              {(cart?.totals ?? []).map((total) => (
                <div
                  key={total.currency}
                  className="flex items-center justify-between gap-3"
                >
                  <dt className="text-slate-500">Subtotal</dt>
                  <dd className="font-bold text-slate-900">
                    {formatMoney(total.subtotal, total.currency)}
                  </dd>
                </div>
              ))}
            </dl>
            <div className="mt-5 rounded-xl bg-slate-50 px-3.5 py-3 text-xs leading-5 text-slate-500">
              Stock is reserved for the items in your cart. Checkout will be
              added in the orders phase.
            </div>
            <Link
              href="/products"
              className="mt-4 block rounded-xl bg-brand px-4 py-2.5 text-center text-sm font-semibold text-white transition hover:bg-brand-dark"
            >
              Continue shopping
            </Link>
          </aside>
        </div>
      )}
    </main>
  );
}
