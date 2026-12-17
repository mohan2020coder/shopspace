import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";

import {
  EmptyState,
  ErrorPanel,
  LoadingPanel,
  Notice,
  PageHeader,
  StatCard,
  StatusBadge,
  formatMoney,
  inputClass,
  primaryButton,
  productStatusTone,
  secondaryButton,
  smallButton,
  stockLabel,
  stockTone,
} from "../components/ui";
import { apiErrorMessage, catalogOptionsApi, productsApi } from "../lib/api";
import type { AdminProduct, ProductStatus } from "../lib/types";

type FeaturedFilter = "all" | "featured" | "standard";

const featuredFilters: { value: FeaturedFilter; label: string }[] = [
  { value: "all", label: "All products" },
  { value: "featured", label: "Featured" },
  { value: "standard", label: "Not featured" },
];

const statusOptions: { value: ProductStatus | "all"; label: string }[] = [
  { value: "all", label: "All statuses" },
  { value: "pending", label: "Pending review" },
  { value: "active", label: "Active" },
  { value: "rejected", label: "Rejected" },
  { value: "draft", label: "Draft" },
  { value: "archived", label: "Archived" },
];

const PAGE_SIZE = 20;

export default function ProductsPage() {
  const queryClient = useQueryClient();
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [featured, setFeatured] = useState<FeaturedFilter>("all");
  const [status, setStatus] = useState<ProductStatus | "all">("all");
  const [page, setPage] = useState(1);
  const [pendingSlug, setPendingSlug] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchInput.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    setPage(1);
  }, [search, featured, status]);

  const listQuery = useQuery({
    queryKey: ["admin-products", { search, featured, status, page }],
    queryFn: () =>
      productsApi.list({
        q: search,
        featured: featured === "all" ? undefined : featured === "featured",
        status: status === "all" ? undefined : status,
        page,
        page_size: PAGE_SIZE,
      }),
  });

  const totalQuery = useQuery({
    queryKey: ["admin-products-count"],
    queryFn: () => productsApi.list({ page_size: 1 }),
  });

  const featuredQuery = useQuery({
    queryKey: ["admin-products-featured-count"],
    queryFn: () => productsApi.list({ featured: true, page_size: 1 }),
  });

  const products = listQuery.data?.results ?? [];
  const count = listQuery.data?.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE));

  async function refresh() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin-products"] }),
      queryClient.invalidateQueries({ queryKey: ["admin-products-count"] }),
      queryClient.invalidateQueries({ queryKey: ["admin-products-featured-count"] }),
    ]);
  }

  const [editingSlug, setEditingSlug] = useState<string | null>(null);
  const [commissionDraft, setCommissionDraft] = useState('');
  const [editProduct, setEditProduct] = useState<AdminProduct | null>(null);
  const [pForm, setPForm] = useState({ name:'', sku:'', category:'', brand:'', price:'', compare_at_price:'', currency:'INR', status:'draft' as ProductStatus, is_featured:false, commission_rate:'', short_description:'', description:'' });
  const categoriesQ = useQuery({ queryKey: ['admin-categories-options'], queryFn: catalogOptionsApi.categories });
  const brandsQ = useQuery({ queryKey: ['admin-brands-options'], queryFn: catalogOptionsApi.brands });
  function startEditCommission(product: AdminProduct) { setEditingSlug(product.slug); setCommissionDraft(product.commission_rate ?? ''); setError(null); setNotice(null); }
  async function openEdit(product: AdminProduct) {
    setError(null); setNotice(null); setPendingSlug(product.slug);
    try {
      const d: any = await productsApi.get(product.slug);
      setEditProduct(product);
      setPForm({ name:d.name ?? product.name, sku:d.sku ?? product.sku, category:d.category?.slug ?? product.category?.slug ?? '', brand:d.brand?.slug ?? '', price:d.price ?? product.price, compare_at_price:d.compare_at_price ?? '', currency:d.currency || 'INR', status:d.status ?? product.status, is_featured:!!d.is_featured, commission_rate:d.commission_rate ?? '', short_description:d.short_description ?? '', description:d.description ?? '' });
    } catch (err) { setError(apiErrorMessage(err)); }
    finally { setPendingSlug(null); }
  }
  async function saveProduct(e: FormEvent) {
    e.preventDefault();
    if (!editProduct) return;
    const rate = pForm.commission_rate.trim();
    if (rate !== '') { const n=Number(rate); if(Number.isNaN(n)||n<0||n>100){ setError('Commission must be 0-100.'); return; } }
    setPendingSlug(editProduct.slug); setError(null); setNotice(null);
    try {
      await productsApi.update(editProduct.slug, {
        name: pForm.name.trim(), sku: pForm.sku.trim(), category: pForm.category, brand: pForm.brand || null,
        price: pForm.price.trim(), compare_at_price: pForm.compare_at_price.trim() || null, currency: pForm.currency.trim().toUpperCase() || 'INR',
        status: pForm.status, is_featured: pForm.is_featured, commission_rate: rate === '' ? null : Number(rate).toFixed(2),
        short_description: pForm.short_description, description: pForm.description,
      } as any);
      await refresh();
      setNotice(`${pForm.name} updated.`);
      setEditProduct(null);
    } catch (err) { setError(apiErrorMessage(err)); } finally { setPendingSlug(null); }
  }

  async function deleteProduct(product: AdminProduct) {
    if (!window.confirm(`Delete "${product.name}"? This cannot be undone.`)) return;
    setPendingSlug(product.slug); setError(null); setNotice(null);
    try { await productsApi.remove(product.slug); await refresh(); setNotice(`${product.name} deleted.`); if (editProduct?.slug===product.slug) setEditProduct(null); }
    catch (err) { setError(apiErrorMessage(err)); } finally { setPendingSlug(null); }
  }
  async function saveCommission(product: AdminProduct, valueOverride?: string) {
    const trimmed = (valueOverride ?? commissionDraft).trim();
    if (trimmed !== '') { const num = Number(trimmed); if (Number.isNaN(num) || num < 0 || num > 100) { setError('Commission must be a number between 0 and 100.'); return; } }
    setPendingSlug(product.slug); setError(null); setNotice(null);
    try {
      await productsApi.update(product.slug, { commission_rate: trimmed === '' ? null : Number(trimmed).toFixed(2) });
      await refresh();
      setNotice(trimmed === '' ? `${product.name} now uses category/seller commission.` : `${product.name} commission set to ${Number(trimmed).toFixed(2)}%.`);
      setEditingSlug(null);
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally { setPendingSlug(null); }
  }

  async function toggleFeatured(product: AdminProduct) {
    setPendingSlug(product.slug);
    setError(null);
    setNotice(null);
    try {
      await productsApi.setFeatured(product.slug, !product.is_featured);
      await refresh();
      setNotice(
        product.is_featured
          ? `${product.name} removed from featured products.`
          : `${product.name} is now featured on the storefront.`,
      );
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setPendingSlug(null);
    }
  }

  const loading = listQuery.isLoading || totalQuery.isLoading || featuredQuery.isLoading;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Merchandising"
        title="Catalog"
        description="Review/approve seller products, edit catalog fields, set commission overrides, and curate featured products. Sellers cannot publish directly."
        actions={
          <button
            type="button"
            onClick={() => void refresh()}
            disabled={listQuery.isFetching}
            className={secondaryButton}
          >
            {listQuery.isFetching ? "Refreshing..." : "Refresh"}
          </button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Total products"
          value={loading ? "-" : (totalQuery.data?.count ?? 0)}
          hint="Across every seller"
        />
        <StatCard
          label="Featured"
          value={loading ? "-" : (featuredQuery.data?.count ?? 0)}
          hint="Shown on the storefront home page"
          tone="amber"
        />
        <StatCard
          label="Matching this view"
          value={loading ? "-" : count}
          hint="Current filters"
          tone="sky"
        />
      </div>

      {notice && (
        <Notice tone="success" title={notice} onDismiss={() => setNotice(null)}>
          Saved.
        </Notice>
      )}

      {editProduct && (
        <form onSubmit={saveProduct} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-3"><div><div className="text-sm font-semibold text-slate-900">Edit product (admin)</div><div className="text-xs text-slate-500">Admins can update catalog fields, featuring, and commission override. Commission precedence: product &gt; category &gt; seller &gt; default 10%.</div></div><button type="button" onClick={()=>setEditProduct(null)} className={smallButton}>Close</button></div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-700">Name</span><input required value={pForm.name} onChange={e=>setPForm({...pForm,name:e.target.value})} className={inputClass} /></label>
            <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-700">SKU</span><input required value={pForm.sku} onChange={e=>setPForm({...pForm,sku:e.target.value})} className={inputClass} /></label>
            <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-700">Category</span><select value={pForm.category} onChange={e=>setPForm({...pForm,category:e.target.value})} className={inputClass}><option value="">Select category</option>{(categoriesQ.data??[]).map(c=><option key={c.slug} value={c.slug}>{c.name}{c.parent?` (${typeof c.parent==='string'?c.parent:c.parent.name})`:''}</option>)}</select></label>
            <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-700">Brand</span><select value={pForm.brand} onChange={e=>setPForm({...pForm,brand:e.target.value})} className={inputClass}><option value="">No brand</option>{(brandsQ.data??[]).map(b=><option key={b.slug} value={b.slug}>{b.name}</option>)}</select></label>
            <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-700">Price</span><input type="number" min="0" step="0.01" required value={pForm.price} onChange={e=>setPForm({...pForm,price:e.target.value})} className={inputClass} /></label>
            <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-700">Compare-at price</span><input type="number" min="0" step="0.01" value={pForm.compare_at_price} onChange={e=>setPForm({...pForm,compare_at_price:e.target.value})} className={inputClass} /></label>
            <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-700">Status</span><select value={pForm.status} onChange={e=>setPForm({...pForm,status:e.target.value as ProductStatus})} className={inputClass}><option value="draft">Draft</option><option value="pending">Pending review</option><option value="active">Active (approved)</option><option value="rejected">Rejected</option><option value="archived">Archived</option></select></label>
            <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-700">Commission % (blank = category/seller/default)</span><input type="number" min="0" max="100" step="0.01" value={pForm.commission_rate} onChange={e=>setPForm({...pForm,commission_rate:e.target.value})} className={inputClass} placeholder="e.g. 5.00" /></label>
            <label className="block flex items-center gap-2 pt-6"><input type="checkbox" checked={pForm.is_featured} onChange={e=>setPForm({...pForm,is_featured:e.target.checked})} /><span className="text-sm text-slate-700">Featured on storefront</span></label>
            <label className="block sm:col-span-2 lg:col-span-3"><span className="mb-1 block text-xs font-semibold text-slate-700">Short description</span><input value={pForm.short_description} onChange={e=>setPForm({...pForm,short_description:e.target.value})} className={inputClass} /></label>
            <label className="block sm:col-span-2 lg:col-span-3"><span className="mb-1 block text-xs font-semibold text-slate-700">Description</span><textarea value={pForm.description} onChange={e=>setPForm({...pForm,description:e.target.value})} className={inputClass} rows={3} /></label>
          </div>
          <div className="flex gap-2"><button type="submit" disabled={pendingSlug===editProduct.slug} className={primaryButton}>{pendingSlug===editProduct.slug?"Saving...":"Save product"}</button><button type="button" onClick={()=>setEditProduct(null)} className={smallButton}>Cancel</button></div>
        </form>
      )}
      {error && (
        <Notice tone="error" title="Could not update catalog" onDismiss={() => setError(null)}>
          {error}
        </Notice>
      )}

      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {featuredFilters.map((filter) => (
            <button
              key={filter.value}
              type="button"
              onClick={() => setFeatured(filter.value)}
              className={
                "rounded-full px-3 py-1.5 text-xs font-semibold transition " +
                (featured === filter.value
                  ? "bg-slate-900 text-white"
                  : "bg-slate-50 text-slate-600 ring-1 ring-inset ring-slate-200 hover:bg-slate-100")
              }
            >
              {filter.label}
            </button>
          ))}
        </div>
        <div className="flex w-full flex-col gap-3 sm:flex-row lg:w-auto">
          <label className="block sm:w-48">
            <span className="sr-only">Filter by product status</span>
            <select
              value={status}
              onChange={(event) => setStatus(event.target.value as ProductStatus | "all")}
              className={inputClass}
            >
              {statusOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block sm:w-72">
            <span className="sr-only">Search products</span>
            <input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search product, SKU, or seller"
              className={inputClass}
            />
          </label>
        </div>
      </div>

      {listQuery.isError && (
        <ErrorPanel
          message={apiErrorMessage(listQuery.error)}
          onRetry={() => void listQuery.refetch()}
        />
      )}

      {listQuery.isLoading && <LoadingPanel label="Loading catalog..." />}

      {listQuery.data && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {products.length > 0 ? (
            <>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                  <thead className="bg-slate-50 text-left text-[11px] uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-5 py-3 font-semibold">Product</th>
                      <th className="px-5 py-3 font-semibold">Seller</th>
                      <th className="px-5 py-3 text-right font-semibold">Price</th>
                      <th className="px-5 py-3 font-semibold">Commission</th>
                      <th className="px-5 py-3 font-semibold">Status</th>
                      <th className="px-5 py-3 font-semibold">Storefront</th>
                      <th className="px-5 py-3 text-right font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {products.map((product) => {
                      const busy = pendingSlug === product.slug;
                      return (
                        <tr key={product.id} className="transition hover:bg-slate-50/70">
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-3">
                              {product.primary_image ? (
                                <img
                                  src={product.primary_image.image_url}
                                  alt={product.primary_image.alt_text || product.name}
                                  className="h-11 w-11 rounded-xl object-cover ring-1 ring-slate-200"
                                />
                              ) : (
                                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-slate-100 text-xs font-bold text-slate-400">
                                  {product.name.slice(0, 2).toUpperCase()}
                                </span>
                              )}
                              <div className="min-w-0">
                                <div className="font-semibold text-slate-900">{product.name}</div>
                                <div className="mt-0.5 text-xs text-slate-500">
                                  {product.sku} / {product.category.name}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-5 py-3.5 text-xs text-slate-600">
                            {product.seller_email}
                          </td>
                          <td className="px-5 py-3.5 text-right font-semibold text-slate-900">
                            {formatMoney(product.price, product.currency)}
                          </td>
                          <td className="px-5 py-3.5 text-xs text-slate-700">{product.commission_rate ? `${product.commission_rate}%` : <span className="text-slate-400">Default</span>}</td>
                          <td className="px-5 py-3.5">
                            <StatusBadge tone={productStatusTone[product.status]}>
                              {product.status}
                            </StatusBadge>
                          </td>
                          <td className="px-5 py-3.5">
                            <StatusBadge tone={stockTone[product.stock_status]}>
                              {stockLabel(product.stock_status)}
                            </StatusBadge>
                            {product.status !== "active" && (
                              <p className="mt-1.5 max-w-[11rem] text-[11px] leading-4 text-amber-700">
                                Hidden from the storefront until active.
                              </p>
                            )}
                          </td>
                          <td className="px-5 py-3.5 text-right whitespace-nowrap">
                            <button type="button" disabled={busy} onClick={() => void openEdit(product)} className={smallButton + " mr-2"}>{busy && !editingSlug ? "..." : "Edit"}</button>
                            {editingSlug === product.slug ? (
                              <span className="inline-flex items-center gap-2 mr-2">
                                <input type="number" min="0" max="100" step="0.01" value={commissionDraft} onChange={(e) => setCommissionDraft(e.target.value)} placeholder="e.g. 5.00" className="w-24 rounded-lg border border-slate-300 px-2 py-1.5 text-xs" />
                                <span className="text-[11px] text-slate-400">blank = default</span>
                                <button type="button" disabled={busy} onClick={() => void saveCommission(product)} className={smallButton}>{busy ? "Saving..." : "Save"}</button>
                                <button type="button" disabled={busy} onClick={() => { setCommissionDraft(''); void saveCommission(product, ''); }} className={smallButton}>Use default</button>
                                <button type="button" disabled={busy} onClick={() => setEditingSlug(null)} className={smallButton}>Cancel</button>
                              </span>
                            ) : (
                              <button type="button" onClick={() => startEditCommission(product)} className={smallButton + " mr-2"}>Commission</button>
                            )}
                            {product.status === "pending" && (
                              <>
                                <button type="button" disabled={busy} onClick={() => void productsApi.update(product.slug,{status:"active"} as any).then(refresh).then(()=>setNotice(`${product.name} approved/published.`)).catch(e=>setError(apiErrorMessage(e)))} className={smallButton + " mr-2 border-emerald-200 text-emerald-700 hover:bg-emerald-50"}>Approve</button>
                                <button type="button" disabled={busy} onClick={() => void productsApi.update(product.slug,{status:"rejected"} as any).then(refresh).then(()=>setNotice(`${product.name} rejected.`)).catch(e=>setError(apiErrorMessage(e)))} className={smallButton + " mr-2 border-rose-200 text-rose-700 hover:bg-rose-50"}>Reject</button>
                              </>
                            )}
                            <button type="button" disabled={busy} onClick={() => void deleteProduct(product)} className={"inline-flex items-center justify-center rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-60 mr-2"}>Delete</button>
                            <button
                              type="button"
                              onClick={() => void toggleFeatured(product)}
                              disabled={busy}
                              className={
                                product.is_featured
                                  ? "inline-flex items-center justify-center rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-60"
                                  : smallButton
                              }
                            >
                              {busy
                                ? "Saving..."
                                : product.is_featured
                                  ? "Remove feature"
                                  : "Feature"}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-5 py-3.5 text-xs text-slate-500">
                <span>
                  Page {page} of {totalPages} / {count} matching products
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setPage((current) => Math.max(1, current - 1))}
                    disabled={page <= 1 || listQuery.isFetching}
                    className={smallButton}
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                    disabled={page >= totalPages || listQuery.isFetching}
                    className={smallButton}
                  >
                    Next
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="p-6">
              <EmptyState
                title="No products match this view"
                description="Try a different search term, status, or featured filter."
                action={
                  <button
                    type="button"
                    onClick={() => {
                      setSearchInput("");
                      setSearch("");
                      setFeatured("all");
                      setStatus("all");
                    }}
                    className={secondaryButton}
                  >
                    Clear filters
                  </button>
                }
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
