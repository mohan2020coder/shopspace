"use client";

import { type FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

import type { Brand, Category } from "@/lib/types";

export interface FilterState {
  q: string;
  category: string;
  brand: string;
  minPrice: string;
  maxPrice: string;
  ordering: string;
}

function buildSearch(state: FilterState): string {
  const params = new URLSearchParams();
  if (state.q.trim()) params.set("q", state.q.trim());
  if (state.category) params.set("category", state.category);
  if (state.brand) params.set("brand", state.brand);
  if (state.minPrice.trim()) params.set("min_price", state.minPrice.trim());
  if (state.maxPrice.trim()) params.set("max_price", state.maxPrice.trim());
  if (state.ordering && state.ordering !== "-created_at") {
    params.set("ordering", state.ordering);
  }
  const query = params.toString();
  return query ? `/products?${query}` : "/products";
}

export function ProductFilters({
  categories,
  brands,
  initial,
}: {
  categories: Category[];
  brands: Brand[];
  initial: FilterState;
}) {
  const router = useRouter();
  const [state, setState] = useState(initial);

  function update<K extends keyof FilterState>(key: K, value: FilterState[K]) {
    setState((current) => ({ ...current, [key]: value }));
  }

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    router.push(buildSearch(state));
  }

  const activeCount = [
    state.q.trim(),
    state.category,
    state.brand,
    state.minPrice.trim(),
    state.maxPrice.trim(),
  ].filter(Boolean).length;

  return (
    <form
      onSubmit={apply}
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          Filters
        </h2>
        {activeCount > 0 && (
          <button
            type="button"
            onClick={() => {
              const cleared: FilterState = {
                q: "",
                category: "",
                brand: "",
                minPrice: "",
                maxPrice: "",
                ordering: state.ordering,
              };
              setState(cleared);
              router.push(
                state.ordering === "-created_at"
                  ? "/products"
                  : `/products?ordering=${state.ordering}`,
              );
            }}
            className="text-xs font-semibold text-brand hover:underline"
          >
            Clear all
          </button>
        )}
      </div>

      <label className="mt-4 block text-sm">
        <span className="font-medium text-slate-700">Search</span>
        <input
          type="search"
          value={state.q}
          onChange={(event) => update("q", event.target.value)}
          placeholder="Name, description or SKU"
          className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
        />
      </label>

      <label className="mt-4 block text-sm">
        <span className="font-medium text-slate-700">Category</span>
        <select
          value={state.category}
          onChange={(event) => update("category", event.target.value)}
          className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
        >
          <option value="">All categories</option>
          {categories.map((category) => (
            <option key={category.slug} value={category.slug}>
              {category.name}
            </option>
          ))}
        </select>
      </label>

      <label className="mt-4 block text-sm">
        <span className="font-medium text-slate-700">Brand</span>
        <select
          value={state.brand}
          onChange={(event) => update("brand", event.target.value)}
          className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
        >
          <option value="">All brands</option>
          {brands.map((brand) => (
            <option key={brand.slug} value={brand.slug}>
              {brand.name}
            </option>
          ))}
        </select>
      </label>

      <div className="mt-4">
        <span className="text-sm font-medium text-slate-700">Price range</span>
        <div className="mt-1.5 grid grid-cols-2 gap-2">
          <input
            inputMode="decimal"
            value={state.minPrice}
            onChange={(event) => update("minPrice", event.target.value)}
            placeholder="Min"
            aria-label="Minimum price"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
          />
          <input
            inputMode="decimal"
            value={state.maxPrice}
            onChange={(event) => update("maxPrice", event.target.value)}
            placeholder="Max"
            aria-label="Maximum price"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
          />
        </div>
      </div>

      <label className="mt-4 block text-sm">
        <span className="font-medium text-slate-700">Sort by</span>
        <select
          value={state.ordering}
          onChange={(event) => update("ordering", event.target.value)}
          className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
        >
          <option value="relevance">Relevance (search)</option>
          <option value="-created_at">Newest</option>
          <option value="price">Price: low to high</option>
          <option value="-price">Price: high to low</option>
          <option value="name">Name: A–Z</option>
          <option value="-name">Name: Z–A</option>
        </select>
      </label>

      <button
        type="submit"
        className="mt-5 w-full rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-dark focus:outline-none focus:ring-2 focus:ring-brand/40"
      >
        Apply filters
      </button>
    </form>
  );
}
