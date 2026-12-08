import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { ProductForm } from "../components/ProductForm";
import { apiErrorMessage, catalogApi } from "../lib/api";
import type { Product, ProductInput } from "../lib/types";

const statusStyles: Record<string, string> = {
  active: "bg-green-100 text-green-700",
  draft: "bg-amber-100 text-amber-700",
  archived: "bg-slate-200 text-slate-700",
};

export default function ProductsPage() {
  const queryClient = useQueryClient();
  const productsQuery = useQuery({
    queryKey: ["seller-products"],
    queryFn: catalogApi.listMine,
  });
  const categoriesQuery = useQuery({
    queryKey: ["categories"],
    queryFn: catalogApi.categories,
  });
  const brandsQuery = useQuery({
    queryKey: ["brands"],
    queryFn: catalogApi.brands,
  });

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loadingEdit, setLoadingEdit] = useState<string | null>(null);

  const categories = categoriesQuery.data ?? [];
  const brands = brandsQuery.data ?? [];

  function startCreate() {
    setEditing(null);
    setFormError(null);
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditing(null);
    setFormError(null);
  }

  async function startEdit(product: Product) {
    setPageError(null);
    setLoadingEdit(product.slug);
    try {
      const detail = await catalogApi.getProduct(product.slug);
      setEditing(detail);
      setFormError(null);
      setShowForm(true);
    } catch (error) {
      setPageError(apiErrorMessage(error));
    } finally {
      setLoadingEdit(null);
    }
  }

  async function handleSave(input: ProductInput) {
    const wasEditing = editing !== null;
    setSubmitting(true);
    setFormError(null);
    try {
      if (wasEditing && editing) {
        await catalogApi.updateProduct(editing.slug, input);
      } else {
        await catalogApi.createProduct(input);
      }
      await queryClient.invalidateQueries({ queryKey: ["seller-products"] });
      await queryClient.invalidateQueries({ queryKey: ["seller-profile"] });
      setNotice(wasEditing ? "Product updated." : "Product created.");
      closeForm();
    } catch (error) {
      setFormError(apiErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(product: Product) {
    if (!window.confirm(`Delete "${product.name}"? This cannot be undone.`)) {
      return;
    }
    setPageError(null);
    try {
      await catalogApi.deleteProduct(product.slug);
      await queryClient.invalidateQueries({ queryKey: ["seller-products"] });
      await queryClient.invalidateQueries({ queryKey: ["seller-profile"] });
      setNotice("Product deleted.");
      if (editing?.slug === product.slug) closeForm();
    } catch (error) {
      setPageError(apiErrorMessage(error));
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Products</h1>
          <p className="mt-1 text-slate-600">
            Create and manage the items your store sells.
          </p>
        </div>
        <button
          type="button"
          onClick={startCreate}
          disabled={categories.length === 0}
          className="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-dark disabled:opacity-60"
        >
          New product
        </button>
      </div>

      {categoriesQuery.isSuccess && categories.length === 0 && (
        <p className="mt-4 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">
          An admin must create at least one category before you can add
          products.
        </p>
      )}

      {pageError && (
        <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {pageError}
        </p>
      )}
      {notice && (
        <p className="mt-4 rounded-md bg-green-50 px-3 py-2 text-sm text-green-700">
          {notice}
        </p>
      )}

      {showForm && categories.length > 0 && (
        <ProductForm
          key={editing?.slug ?? "new"}
          initial={editing}
          categories={categories}
          brands={brands}
          submitting={submitting}
          error={formError}
          onCancel={closeForm}
          onSubmit={handleSave}
        />
      )}

      {productsQuery.isLoading && (
        <p className="mt-8 text-sm text-slate-500">Loading products…</p>
      )}

      {productsQuery.isError && (
        <p className="mt-8 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {apiErrorMessage(productsQuery.error)}
        </p>
      )}

      {productsQuery.data && (
        <div className="mt-8 overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">SKU</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {productsQuery.data.results.map((product) => (
                <tr key={product.id}>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">
                      {product.name}
                    </div>
                    <div className="text-xs text-slate-500">
                      /products/{product.slug}
                      {product.is_featured && (
                        <span className="ml-2 rounded bg-brand/10 px-1.5 py-0.5 text-[11px] font-medium text-brand">
                          featured
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">
                    {product.sku}
                  </td>
                  <td className="px-4 py-3">{product.category.name}</td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {product.currency} {product.price}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={
                        "rounded-full px-2.5 py-1 text-xs font-medium capitalize " +
                        (statusStyles[product.status] ??
                          "bg-slate-100 text-slate-700")
                      }
                    >
                      {product.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => startEdit(product)}
                      disabled={loadingEdit === product.slug}
                      className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                    >
                      {loadingEdit === product.slug ? "Loading…" : "Edit"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(product)}
                      className="ml-2 rounded-md border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {productsQuery.data.results.length === 0 && (
            <p className="px-4 py-10 text-center text-sm text-slate-500">
              No products yet. Create your first product to get started.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
