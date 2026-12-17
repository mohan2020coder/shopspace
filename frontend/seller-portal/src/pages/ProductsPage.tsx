import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";

import { ProductForm } from "../components/ProductForm";
import {
  EmptyState,
  ErrorPanel,
  LoadingPanel,
  Notice,
  PageHeader,
  StatusBadge,
  formatMoney,
  primaryButton,
  productStatusTone,
  smallButton,
  smallDangerButton,
  stockTone,
} from "../components/ui";
import { apiErrorMessage, catalogApi } from "../lib/api";
import type { Product, ProductInput, ProductStatus } from "../lib/types";

type Filter = "all" | ProductStatus;

const filters: Filter[] = ["all", "pending", "active", "rejected", "draft", "archived"];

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
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  const categories = categoriesQuery.data ?? [];
  const brands = brandsQuery.data ?? [];
  const rows = productsQuery.data?.results ?? [];

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return rows.filter((product) => {
      if (filter !== "all" && product.status !== filter) return false;
      if (!term) return true;
      return (
        product.name.toLowerCase().includes(term) ||
        product.sku.toLowerCase().includes(term) ||
        product.category.name.toLowerCase().includes(term)
      );
    });
  }, [rows, search, filter]);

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
    <div className="space-y-6">
      <PageHeader
        eyebrow="Catalog"
        title="Products"
        description="Create and manage the items your store sells. Changes appear on the storefront immediately."
        actions={
          <button
            type="button"
            onClick={startCreate}
            disabled={categories.length === 0}
            className={primaryButton}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="h-4 w-4"
              aria-hidden="true"
            >
              <path d="M12 5v14M5 12h14" strokeLinecap="round" />
            </svg>
            New product
          </button>
        }
      />

      {categoriesQuery.isSuccess && categories.length === 0 && (
        <Notice tone="warning" title="Categories required">
          An admin must create at least one category before you can add
          products.
        </Notice>
      )}

      <Notice tone="info" title="Product approval">Sellers submit products for review. Only admin can publish/reject. Commission is set by admin.</Notice>
      {pageError && (
        <Notice tone="error" title="Could not complete that action" onDismiss={() => setPageError(null)}>
          {pageError}
        </Notice>
      )}
      {notice && (
        <Notice tone="success" title={notice} onDismiss={() => setNotice(null)}>
          Your storefront catalog has been updated.
        </Notice>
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

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap gap-1.5">
          {filters.map((value) => {
            const count =
              value === "all"
                ? rows.length
                : rows.filter((product) => product.status === value).length;
            return (
              <button
                key={value}
                type="button"
                onClick={() => setFilter(value)}
                className={
                  "rounded-full px-3 py-1.5 text-xs font-semibold capitalize transition " +
                  (filter === value
                    ? "bg-slate-900 text-white"
                    : "bg-white text-slate-600 ring-1 ring-inset ring-slate-200 hover:bg-slate-50")
                }
              >
                {value} ({count})
              </button>
            );
          })}
        </div>
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search products, SKU or category"
          className="w-full max-w-xs rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm shadow-sm transition placeholder:text-slate-400 focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/10"
        />
      </div>

      {productsQuery.isLoading && <LoadingPanel label="Loading products…" />}

      {productsQuery.isError && (
        <ErrorPanel
          message={apiErrorMessage(productsQuery.error)}
          onRetry={() => void productsQuery.refetch()}
        />
      )}

      {productsQuery.data && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {visible.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-[11px] uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Product</th>
                    <th className="px-5 py-3 font-semibold">Category</th>
                    <th className="px-5 py-3 font-semibold">Price</th>
                    <th className="px-5 py-3 font-semibold">Stock</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 text-right font-semibold">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visible.map((product) => (
                    <tr key={product.id} className="transition hover:bg-slate-50/70">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          {product.primary_image ? (
                            <img
                              src={product.primary_image.image_url}
                              alt=""
                              className="h-11 w-11 shrink-0 rounded-xl border border-slate-200 object-cover"
                            />
                          ) : (
                            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-slate-100 text-[10px] font-bold uppercase text-slate-400">
                              No img
                            </span>
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="truncate font-semibold text-slate-900">
                                {product.name}
                              </span>
                              {product.is_featured && (
                                <StatusBadge tone="brand">Featured</StatusBadge>
                              )}
                            </div>
                            <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                              {product.sku}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-slate-600">
                        {product.category.name}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 font-semibold text-slate-900">
                        {formatMoney(product.price, product.currency)}
                      </td>
                      <td className="px-5 py-3.5">
                        {product.stock_status ? (
                          <div>
                            <StatusBadge tone={stockTone[product.stock_status]}>
                              {product.stock_status.replaceAll("_", " ")}
                            </StatusBadge>
                            <p className="mt-1 text-[11px] text-slate-400">
                              {product.available_quantity ?? 0} available
                            </p>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge tone={productStatusTone[product.status]}>
                          {product.status}
                        </StatusBadge>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => startEdit(product)}
                          disabled={loadingEdit === product.slug}
                          className={smallButton}
                        >
                          {loadingEdit === product.slug ? "Loading…" : "Edit"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(product)}
                          className={"ml-2 " + smallDangerButton}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-6">
              <EmptyState
                title={rows.length === 0 ? "No products yet" : "No matching products"}
                description={
                  rows.length === 0
                    ? "Create your first listing to start selling on ShopSphere."
                    : "Try a different search term or status filter."
                }
                action={
                  rows.length === 0 ? (
                    <button type="button" onClick={startCreate} className={primaryButton}>
                      Create a product
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setSearch("");
                        setFilter("all");
                      }}
                      className={primaryButton}
                    >
                      Clear filters
                    </button>
                  )
                }
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
