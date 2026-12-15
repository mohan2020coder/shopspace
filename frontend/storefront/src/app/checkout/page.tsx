"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { apiErrorMessage, ordersApi } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useCommerce } from "@/lib/commerce-context";
import { formatMoney, initials } from "@/lib/format";
import type { CheckoutInput } from "@/lib/types";

const initialForm: CheckoutInput = {
  shipping_name: "",
  shipping_phone: "",
  shipping_address1: "",
  shipping_address2: "",
  shipping_city: "",
  shipping_state: "",
  shipping_postal_code: "",
  shipping_country: "India",
  customer_note: "",
};

const fieldClass =
  "mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm transition placeholder:text-slate-400 focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/10 disabled:bg-slate-100";

const labelClass = "text-sm font-semibold text-slate-700";

export default function CheckoutPage() {
  const { user, loading: authLoading } = useAuth();
  const { cart, loading: cartLoading, refresh } = useCommerce();
  const router = useRouter();
  const [form, setForm] = useState<CheckoutInput>(initialForm);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const prefilled = useRef(false);

  useEffect(() => {
    if (!user || prefilled.current) return;
    prefilled.current = true;
    const fullName =
      [user.first_name, user.last_name].filter(Boolean).join(" ") ||
      user.profile?.full_name ||
      "";
    setForm((current) => ({
      ...current,
      shipping_name: current.shipping_name || fullName,
      shipping_phone: current.shipping_phone || user.profile?.phone || "",
    }));
  }, [user]);

  function setField<K extends keyof CheckoutInput>(
    key: K,
    value: CheckoutInput[K],
  ) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const order = await ordersApi.checkout(form);
      await refresh();
      router.push(`/orders/${encodeURIComponent(order.number)}/pay`);
    } catch (err) {
      setError(
        apiErrorMessage(err, "Could not place your order. Please try again."),
      );
      setSubmitting(false);
    }
  }

  if (authLoading) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-12">
        <p className="text-sm text-slate-500">Preparing checkout…</p>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="mx-auto max-w-lg px-6 py-16 text-center">
        <h1 className="text-2xl font-bold text-slate-900">
          Sign in to check out
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          Your cart and reserved stock are tied to your account.
        </p>
        <Link
          href="/login?next=/checkout"
          className="mt-6 inline-flex rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-dark"
        >
          Sign in
        </Link>
      </main>
    );
  }

  if (cartLoading && !cart) {
    return (
      <main className="mx-auto max-w-5xl px-6 py-12">
        <div className="h-8 w-48 animate-pulse rounded-lg bg-slate-100" />
        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="h-96 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          <div className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        </div>
      </main>
    );
  }

  const lines = cart?.items ?? [];

  if (lines.length === 0) {
    return (
      <main className="mx-auto max-w-lg px-6 py-16 text-center">
        <h1 className="text-2xl font-bold text-slate-900">
          Your cart is empty
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          Add a product before starting checkout.
        </p>
        <Link
          href="/products"
          className="mt-6 inline-flex rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-dark"
        >
          Browse products
        </Link>
      </main>
    );
  }

  const total = cart?.totals[0];
  const multipleCurrencies = (cart?.totals.length ?? 0) > 1;

  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-brand">
            Secure checkout
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
            Shipping details
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Stock is already reserved for the{" "}
            {cart?.distinct_item_count ?? 0} product
            {(cart?.distinct_item_count ?? 0) === 1 ? "" : "s"} in your cart.
          </p>
        </div>
        <Link
          href="/cart"
          className="text-sm font-semibold text-brand hover:underline"
        >
          Back to cart
        </Link>
      </div>

      {error && (
        <p className="mt-5 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </p>
      )}

      <form
        onSubmit={submit}
        className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]"
      >
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block sm:col-span-2">
              <span className={labelClass}>Full name</span>
              <input
                value={form.shipping_name}
                onChange={(event) =>
                  setField("shipping_name", event.target.value)
                }
                className={fieldClass}
                autoComplete="name"
                required
              />
            </label>

            <label className="block">
              <span className={labelClass}>Phone</span>
              <input
                value={form.shipping_phone}
                onChange={(event) =>
                  setField("shipping_phone", event.target.value)
                }
                className={fieldClass}
                autoComplete="tel"
                required
              />
            </label>

            <label className="block">
              <span className={labelClass}>Postal code</span>
              <input
                value={form.shipping_postal_code}
                onChange={(event) =>
                  setField("shipping_postal_code", event.target.value)
                }
                className={fieldClass}
                autoComplete="postal-code"
                required
              />
            </label>

            <label className="block sm:col-span-2">
              <span className={labelClass}>Address line 1</span>
              <input
                value={form.shipping_address1}
                onChange={(event) =>
                  setField("shipping_address1", event.target.value)
                }
                className={fieldClass}
                autoComplete="address-line1"
                required
              />
            </label>

            <label className="block sm:col-span-2">
              <span className={labelClass}>Address line 2 (optional)</span>
              <input
                value={form.shipping_address2}
                onChange={(event) =>
                  setField("shipping_address2", event.target.value)
                }
                className={fieldClass}
                autoComplete="address-line2"
              />
            </label>

            <label className="block">
              <span className={labelClass}>City</span>
              <input
                value={form.shipping_city}
                onChange={(event) =>
                  setField("shipping_city", event.target.value)
                }
                className={fieldClass}
                autoComplete="address-level2"
                required
              />
            </label>

            <label className="block">
              <span className={labelClass}>State</span>
              <input
                value={form.shipping_state}
                onChange={(event) =>
                  setField("shipping_state", event.target.value)
                }
                className={fieldClass}
                autoComplete="address-level1"
                required
              />
            </label>

            <label className="block">
              <span className={labelClass}>Country</span>
              <input
                value={form.shipping_country ?? ""}
                onChange={(event) =>
                  setField("shipping_country", event.target.value)
                }
                className={fieldClass}
                autoComplete="country-name"
                required
              />
            </label>

            <label className="block sm:col-span-2">
              <span className={labelClass}>Delivery note (optional)</span>
              <textarea
                value={form.customer_note}
                onChange={(event) =>
                  setField("customer_note", event.target.value)
                }
                className={fieldClass}
                rows={3}
                placeholder="Landmark, preferred delivery time, or instructions"
              />
            </label>
          </div>
        </section>

        <aside className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:sticky lg:top-24">
          <h2 className="text-lg font-bold tracking-tight text-slate-900">
            Order summary
          </h2>

          <ul className="mt-4 space-y-3">
            {lines.map((line) => (
              <li key={line.id} className="flex items-center gap-3">
                <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-lg bg-slate-100">
                  {line.product.primary_image?.image_url ? (
                    <img
                      src={line.product.primary_image.image_url}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="text-xs font-black text-slate-300">
                      {initials(line.product.name)}
                    </span>
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-slate-900">
                    {line.product.name}
                  </span>
                  <span className="block text-xs text-slate-500">
                    Qty {line.quantity}
                  </span>
                </span>
                <span className="text-sm font-semibold text-slate-900">
                  {formatMoney(line.line_total, line.product.currency)}
                </span>
              </li>
            ))}
          </ul>

          {total && (
            <dl className="mt-5 space-y-3 border-t border-slate-100 pt-4 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-500">Subtotal</dt>
                <dd className="font-semibold text-slate-900">
                  {formatMoney(total.subtotal, total.currency)}
                </dd>
              </div>
              {Number(total.discount) > 0 && (
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-emerald-600">Discount</dt>
                  <dd className="font-semibold text-emerald-600">
                    -{formatMoney(total.discount, total.currency)}
                  </dd>
                </div>
              )}
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-500">Shipping</dt>
                <dd className="font-semibold text-slate-900">
                  {Number(total.shipping) > 0 ? formatMoney(total.shipping, total.currency) : "Free"}
                </dd>
              </div>
              {cart?.shipping_method && (
                <div className="flex items-center justify-between gap-3 text-xs">
                  <dt className="text-slate-500">Method</dt>
                  <dd className="font-medium text-slate-700">{cart.shipping_method.name}</dd>
                </div>
              )}
              {cart?.coupon?.applied && (
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-emerald-600">
                    Coupon {cart.coupon.code}
                  </dt>
                  <dd className="font-semibold text-emerald-600">
                    Included
                  </dd>
                </div>
              )}
              <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
                <dt className="font-semibold text-slate-900">Total</dt>
                <dd className="text-base font-black text-slate-900">
                  {formatMoney(total.total, total.currency)}
                </dd>
              </div>
            </dl>
          )}

          {multipleCurrencies && (
            <p className="mt-4 rounded-xl bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-700">
              Checkout needs every item in the same currency. Remove items from
              other currencies to continue.
            </p>
          )}

          <button
            type="submit"
            disabled={submitting || multipleCurrencies}
            className="mt-5 w-full rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-white transition hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? "Placing order…" : "Continue to payment"}
          </button>
          <p className="mt-3 text-center text-xs leading-5 text-slate-500">
            Placing the order reserves your items, then takes you to secure
            payment.
          </p>
        </aside>
      </form>
    </main>
  );
}
