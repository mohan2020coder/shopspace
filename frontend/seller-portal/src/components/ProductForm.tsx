import { type FormEvent, useState } from "react";

import type {
  BrandOption,
  CategoryOption,
  Product,
  ProductInput,
  ProductStatus,
} from "../lib/types";
import {
  Notice,
  inputClass,
  labelText,
  primaryButton,
  secondaryButton,
} from "./ui";

interface ProductFormProps {
  initial: Product | null;
  categories: CategoryOption[];
  brands: BrandOption[];
  submitting: boolean;
  error: string | null;
  onCancel: () => void;
  onSubmit: (input: ProductInput) => void;
}

interface FormState {
  name: string;
  sku: string;
  category: string;
  brand: string;
  price: string;
  compare_at_price: string;
  currency: string;
  status: ProductStatus;
  short_description: string;
  description: string;
  images: string;
  is_featured: boolean;
}

function initialState(
  product: Product | null,
  categories: CategoryOption[],
): FormState {
  return {
    name: product?.name ?? "",
    sku: product?.sku ?? "",
    category: product?.category.slug ?? categories[0]?.slug ?? "",
    brand: product?.brand?.slug ?? "",
    price: product?.price ?? "",
    compare_at_price: product?.compare_at_price ?? "",
    currency: product?.currency ?? "INR",
    status: product?.status ?? "draft",
    short_description: product?.short_description ?? "",
    description: product?.description ?? "",
    images: product?.images?.map((image) => image.image_url).join("\n") ?? "",
    is_featured: product?.is_featured ?? false,
  };
}

export function ProductForm({
  initial,
  categories,
  brands,
  submitting,
  error,
  onCancel,
  onSubmit,
}: ProductFormProps) {
  const [form, setForm] = useState<FormState>(() =>
    initialState(initial, categories),
  );

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const images = form.images
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((image_url, index) => ({
        image_url,
        is_primary: index === 0,
        ordering: index,
      }));

    onSubmit({
      name: form.name.trim(),
      sku: form.sku.trim(),
      category: form.category,
      brand: form.brand || null,
      price: form.price.trim(),
      compare_at_price: form.compare_at_price.trim()
        ? form.compare_at_price.trim()
        : null,
      currency: form.currency.trim().toUpperCase() || "INR",
      status: form.status,
      short_description: form.short_description.trim(),
      description: form.description.trim(),
      images,
      is_featured: form.is_featured,
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-6 py-4">
        <div>
          <h2 className="text-base font-bold tracking-tight text-slate-900">
            {initial ? "Edit product" : "New product"}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {initial
              ? `Editing ${initial.name}`
              : "Add a listing to your storefront catalog."}
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Close product form"
          className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-200 hover:text-slate-700"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="h-4 w-4"
            aria-hidden="true"
          >
            <path d="m6 6 12 12M18 6 6 18" strokeLinecap="round" />
          </svg>
        </button>
      </div>

      <div className="space-y-7 p-6">
        {error && (
          <Notice tone="error" title="Could not save this product">
            {error}
          </Notice>
        )}

        <section>
          <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-slate-400">
            Basics
          </h3>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className={labelText}>Name</span>
              <input
                required
                value={form.name}
                onChange={(event) => update("name", event.target.value)}
                placeholder="Wireless noise-cancelling headphones"
                className={inputClass}
              />
            </label>
            <label className="block">
              <span className={labelText}>SKU</span>
              <input
                required
                value={form.sku}
                onChange={(event) => update("sku", event.target.value)}
                placeholder="ACME-HEADPHONES-01"
                className={inputClass + " font-mono"}
              />
            </label>
            <label className="block">
              <span className={labelText}>Category</span>
              <select
                required
                value={form.category}
                onChange={(event) => update("category", event.target.value)}
                className={inputClass}
              >
                {categories.map((category) => (
                  <option key={category.slug} value={category.slug}>
                    {category.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className={labelText}>Brand (optional)</span>
              <select
                value={form.brand}
                onChange={(event) => update("brand", event.target.value)}
                className={inputClass}
              >
                <option value="">No brand</option>
                {brands.map((brand) => (
                  <option key={brand.slug} value={brand.slug}>
                    {brand.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </section>

        <section>
          <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-slate-400">
            Pricing and visibility
          </h3>
          <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block">
              <span className={labelText}>Price</span>
              <input
                required
                inputMode="decimal"
                value={form.price}
                onChange={(event) => update("price", event.target.value)}
                placeholder="2499.00"
                className={inputClass}
              />
            </label>
            <label className="block">
              <span className={labelText}>Compare-at (optional)</span>
              <input
                inputMode="decimal"
                value={form.compare_at_price}
                onChange={(event) =>
                  update("compare_at_price", event.target.value)
                }
                placeholder="2999.00"
                className={inputClass}
              />
            </label>
            <label className="block">
              <span className={labelText}>Currency</span>
              <input
                value={form.currency}
                maxLength={3}
                onChange={(event) =>
                  update("currency", event.target.value.toUpperCase())
                }
                className={inputClass + " font-mono uppercase"}
              />
            </label>
            <label className="block">
              <span className={labelText}>Status</span>
              <select
                value={form.status}
                onChange={(event) =>
                  update("status", event.target.value as ProductStatus)
                }
                className={inputClass}
              >
                <option value="draft">Draft — not public</option>
                <option value="active">Active — live on storefront</option>
                <option value="archived">Archived — hidden</option>
              </select>
            </label>
          </div>
          <label className="mt-4 flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3">
            <input
              type="checkbox"
              checked={form.is_featured}
              onChange={(event) => update("is_featured", event.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-brand"
            />
            <span>
              <span className="block text-sm font-semibold text-slate-800">
                Feature this product
              </span>
              <span className="block text-xs text-slate-500">
                Featured products are eligible for the storefront home page.
              </span>
            </span>
          </label>
        </section>

        <section>
          <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-slate-400">
            Content
          </h3>
          <div className="mt-3 space-y-4">
            <label className="block">
              <span className={labelText}>Short description</span>
              <input
                maxLength={300}
                value={form.short_description}
                onChange={(event) =>
                  update("short_description", event.target.value)
                }
                placeholder="A one-line summary shown on product cards."
                className={inputClass}
              />
            </label>
            <label className="block">
              <span className={labelText}>Full description</span>
              <textarea
                rows={5}
                value={form.description}
                onChange={(event) => update("description", event.target.value)}
                placeholder="Explain materials, dimensions, what is in the box, and anything else shoppers should know."
                className={inputClass}
              />
            </label>
          </div>
        </section>

        <section>
          <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-slate-400">
            Images
          </h3>
          <label className="mt-3 block">
            <span className={labelText}>Image URLs</span>
            <textarea
              rows={3}
              value={form.images}
              placeholder={"https://example.com/photo-1.jpg\nhttps://example.com/photo-2.jpg"}
              onChange={(event) => update("images", event.target.value)}
              className={inputClass + " font-mono text-xs"}
            />
            <span className="mt-1.5 block text-xs text-slate-500">
              One URL per line. The first image becomes the primary image.
            </span>
          </label>
        </section>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 bg-slate-50/70 px-6 py-4">
        <button type="button" onClick={onCancel} className={secondaryButton}>
          Cancel
        </button>
        <button type="submit" disabled={submitting} className={primaryButton}>
          {submitting
            ? "Saving…"
            : initial
              ? "Save product"
              : "Create product"}
        </button>
      </div>
    </form>
  );
}
