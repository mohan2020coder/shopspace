import { type FormEvent, useState } from "react";

import type {
  BrandOption,
  CategoryOption,
  Product,
  ProductInput,
  ProductStatus,
} from "../lib/types";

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
      className="mt-6 space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
    >
      <h2 className="text-lg font-semibold">
        {initial ? "Edit product" : "New product"}
      </h2>

      {error && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="font-medium text-slate-700">Name</span>
          <input
            required
            value={form.name}
            onChange={(event) => update("name", event.target.value)}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 focus:border-brand focus:outline-none"
          />
        </label>
        <label className="block text-sm">
          <span className="font-medium text-slate-700">SKU</span>
          <input
            required
            value={form.sku}
            onChange={(event) => update("sku", event.target.value)}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-brand focus:outline-none"
          />
        </label>
        <label className="block text-sm">
          <span className="font-medium text-slate-700">Category</span>
          <select
            required
            value={form.category}
            onChange={(event) => update("category", event.target.value)}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 focus:border-brand focus:outline-none"
          >
            {categories.map((category) => (
              <option key={category.slug} value={category.slug}>
                {category.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          <span className="font-medium text-slate-700">Brand (optional)</span>
          <select
            value={form.brand}
            onChange={(event) => update("brand", event.target.value)}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 focus:border-brand focus:outline-none"
          >
            <option value="">No brand</option>
            {brands.map((brand) => (
              <option key={brand.slug} value={brand.slug}>
                {brand.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          <span className="font-medium text-slate-700">Price</span>
          <input
            required
            inputMode="decimal"
            value={form.price}
            onChange={(event) => update("price", event.target.value)}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 focus:border-brand focus:outline-none"
          />
        </label>
        <label className="block text-sm">
          <span className="font-medium text-slate-700">
            Compare-at price (optional)
          </span>
          <input
            inputMode="decimal"
            value={form.compare_at_price}
            onChange={(event) =>
              update("compare_at_price", event.target.value)
            }
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 focus:border-brand focus:outline-none"
          />
        </label>
        <label className="block text-sm">
          <span className="font-medium text-slate-700">Currency</span>
          <input
            value={form.currency}
            maxLength={3}
            onChange={(event) =>
              update("currency", event.target.value.toUpperCase())
            }
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm uppercase focus:border-brand focus:outline-none"
          />
        </label>
        <label className="block text-sm">
          <span className="font-medium text-slate-700">Status</span>
          <select
            value={form.status}
            onChange={(event) =>
              update("status", event.target.value as ProductStatus)
            }
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 focus:border-brand focus:outline-none"
          >
            <option value="draft">Draft</option>
            <option value="active">Active</option>
            <option value="archived">Archived</option>
          </select>
        </label>
      </div>

      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input
          type="checkbox"
          checked={form.is_featured}
          onChange={(event) => update("is_featured", event.target.checked)}
          className="h-4 w-4 rounded border-slate-300"
        />
        Feature this product on the storefront
      </label>

      <label className="block text-sm">
        <span className="font-medium text-slate-700">Short description</span>
        <input
          maxLength={300}
          value={form.short_description}
          onChange={(event) =>
            update("short_description", event.target.value)
          }
          className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 focus:border-brand focus:outline-none"
        />
      </label>

      <label className="block text-sm">
        <span className="font-medium text-slate-700">Description</span>
        <textarea
          rows={5}
          value={form.description}
          onChange={(event) => update("description", event.target.value)}
          className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 focus:border-brand focus:outline-none"
        />
      </label>

      <label className="block text-sm">
        <span className="font-medium text-slate-700">Image URLs</span>
        <textarea
          rows={3}
          value={form.images}
          placeholder="One image URL per line. The first image is the primary one."
          onChange={(event) => update("images", event.target.value)}
          className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-xs focus:border-brand focus:outline-none"
        />
      </label>

      <div className="flex gap-3">
        <button
          type="submit"
          disabled={submitting}
          className="rounded-md bg-brand px-4 py-2 font-medium text-white hover:bg-brand-dark disabled:opacity-60"
        >
          {submitting ? "Saving…" : initial ? "Save product" : "Create product"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-md border border-slate-300 px-4 py-2 font-medium text-slate-700 hover:bg-slate-50"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
