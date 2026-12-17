import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState, type FormEvent } from "react";

import { ErrorPanel, LoadingPanel, Notice, PageHeader, StatCard, StatusBadge, primaryButton, smallButton, smallDangerButton } from "../components/ui";
import { apiErrorMessage, categoriesApi } from "../lib/api";
import type { CategoryOption } from "../lib/types";

type FormState = { name: string; slug: string; description: string; image_url: string; parent_slug: string; is_active: boolean; ordering: string; commission_rate: string };
const empty: FormState = { name: "", slug: "", description: "", image_url: "", parent_slug: "", is_active: true, ordering: "0", commission_rate: "" };

function parentSlug(p: CategoryOption['parent']): string {
  if (!p) return "";
  return typeof p === 'string' ? p : p.slug;
}
function parentName(p: CategoryOption['parent']): string {
  if (!p) return "";
  return typeof p === 'string' ? p : p.name;
}
function toForm(c: CategoryOption): FormState {
  return { name: c.name, slug: c.slug, description: c.description ?? "", image_url: c.image_url ?? "", parent_slug: parentSlug(c.parent), is_active: c.is_active ?? true, ordering: String(c.ordering ?? 0), commission_rate: c.commission_rate ?? "" };
}

export default function CategoriesPage() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin-categories"], queryFn: categoriesApi.list });
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [editing, setEditing] = useState<CategoryOption | "new" | null>(null);
  const [form, setForm] = useState<FormState>(empty);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (q.data ?? []).filter((c) => !term || c.name.toLowerCase().includes(term) || c.slug.toLowerCase().includes(term) || parentName(c.parent).toLowerCase().includes(term));
  }, [q.data, search]);

  function startNew() { setEditing("new"); setForm(empty); setError(null); setNotice(null); }
  function startEdit(c: CategoryOption) { setEditing(c); setForm(toForm(c)); setError(null); setNotice(null); }
  function cancel() { setEditing(null); setForm(empty); }

  async function save(e: FormEvent) {
    e.preventDefault();
    const trimmedRate = form.commission_rate.trim();
    if (trimmedRate !== "") { const n = Number(trimmedRate); if (Number.isNaN(n) || n < 0 || n > 100) { setError("Commission must be 0-100."); return; } }
    const body = {
      name: form.name.trim(),
      slug: form.slug.trim() || undefined,
      description: form.description.trim(),
      image_url: form.image_url.trim(),
      parent_slug: form.parent_slug || null,
      is_active: form.is_active,
      ordering: Number(form.ordering || 0),
      commission_rate: trimmedRate === "" ? null : Number(trimmedRate).toFixed(2),
    };
    const key = editing === "new" ? "new" : (editing as CategoryOption).slug;
    setBusy(key); setError(null); setNotice(null);
    try {
      if (editing === "new") { await categoriesApi.create(body); setNotice(`Category "${body.name}" created.`); }
      else { await categoriesApi.update((editing as CategoryOption).slug, body); setNotice(`Category "${body.name}" updated.`); }
      await qc.invalidateQueries({ queryKey: ["admin-categories"] });
      cancel();
    } catch (err) { setError(apiErrorMessage(err)); } finally { setBusy(null); }
  }

  async function remove(c: CategoryOption) {
    if (!window.confirm(`Delete category "${c.name}"? Products/children may block deletion.`)) return;
    setBusy(c.slug); setError(null); setNotice(null);
    try { await categoriesApi.remove(c.slug); await qc.invalidateQueries({ queryKey: ["admin-categories"] }); setNotice(`Category "${c.name}" deleted.`); }
    catch (err) { setError(apiErrorMessage(err)); } finally { setBusy(null); }
  }

  const parents = (q.data ?? []).filter((c) => !editing || editing === "new" || c.slug !== editing.slug);

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Catalog" title="Categories" description="Create categories/subcategories and set category commission override. Precedence: product > category > seller > default 10% (admin controls)."
        actions={<button type="button" onClick={startNew} className={primaryButton}>New category</button>} />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Categories" value={q.data?.length ?? 0} hint="All categories" />
        <StatCard label="Subcategories" value={(q.data ?? []).filter((c) => c.parent).length} hint="Have a parent" tone="slate" />
        <StatCard label="With commission override" value={(q.data ?? []).filter((c) => c.commission_rate !== null).length} hint="Category-specific %" tone="amber" />
      </div>
      {error && <Notice tone="error" title="Action failed" onDismiss={() => setError(null)}>{error}</Notice>}
      {notice && <Notice tone="success" title={notice} onDismiss={() => setNotice(null)}>Saved.</Notice>}

      {editing && (
        <form onSubmit={save} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <div className="text-sm font-semibold text-slate-900">{editing === "new" ? "Create category" : `Edit: ${(editing as CategoryOption).name}`}</div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-700">Name *</span><input required value={form.name} onChange={(e)=>setForm({...form,name:e.target.value})} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /></label>
            <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-700">Slug (optional)</span><input value={form.slug} onChange={(e)=>setForm({...form,slug:e.target.value})} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" placeholder="auto from name" /></label>
            <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-700">Parent category (for subcategory)</span>
              <select value={form.parent_slug} onChange={(e)=>setForm({...form,parent_slug:e.target.value})} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white">
                <option value="">? None (top-level) ?</option>
                {parents.map((c)=><option key={c.slug} value={c.slug}>{c.name}</option>)}
              </select>
            </label>
            <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-700">Commission % (blank = default/seller)</span><input type="number" min="0" max="100" step="0.01" value={form.commission_rate} onChange={(e)=>setForm({...form,commission_rate:e.target.value})} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" placeholder="e.g. 7.50" /></label>
            <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-700">Ordering</span><input type="number" value={form.ordering} onChange={(e)=>setForm({...form,ordering:e.target.value})} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /></label>
            <label className="block flex items-center gap-2 pt-6"><input type="checkbox" checked={form.is_active} onChange={(e)=>setForm({...form,is_active:e.target.checked})} /><span className="text-sm text-slate-700">Active</span></label>
            <label className="block sm:col-span-2 lg:col-span-3"><span className="mb-1 block text-xs font-semibold text-slate-700">Description</span><input value={form.description} onChange={(e)=>setForm({...form,description:e.target.value})} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /></label>
            <label className="block sm:col-span-2 lg:col-span-3"><span className="mb-1 block text-xs font-semibold text-slate-700">Image URL</span><input value={form.image_url} onChange={(e)=>setForm({...form,image_url:e.target.value})} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /></label>
          </div>
          <div className="flex gap-2">
            <button type="submit" disabled={!!busy} className={primaryButton}>{busy ? "Saving..." : "Save category"}</button>
            <button type="button" onClick={cancel} className={smallButton}>Cancel</button>
          </div>
        </form>
      )}

      <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search categories" className="w-full max-w-xs rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm shadow-sm" />
      {q.isLoading && <LoadingPanel label="Loading categories..." />}
      {q.isError && <ErrorPanel message={apiErrorMessage(q.error)} onRetry={() => void q.refetch()} />}
      {q.data && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-[11px] uppercase tracking-wide text-slate-500">
                <tr><th className="px-5 py-3 font-semibold">Category</th><th className="px-5 py-3 font-semibold">Parent</th><th className="px-5 py-3 font-semibold">Commission</th><th className="px-5 py-3 font-semibold">Order</th><th className="px-5 py-3 font-semibold">Active</th><th className="px-5 py-3 text-right font-semibold">Actions</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5"><div className="font-semibold text-slate-900">{c.name}</div><div className="text-xs text-slate-400 font-mono">/{c.slug}</div></td>
                    <td className="px-5 py-3.5 text-slate-600">{parentName(c.parent) || <span className="text-slate-400">Top-level</span>}</td>
                    <td className="px-5 py-3.5">{c.commission_rate ? <span className="font-medium text-slate-900">{c.commission_rate}%</span> : <span className="text-slate-400">Default / seller</span>}</td>
                    <td className="px-5 py-3.5 text-slate-600">{c.ordering ?? 0}</td>
                    <td className="px-5 py-3.5"><StatusBadge tone={c.is_active ? "emerald" : "slate"}>{c.is_active ? "active" : "inactive"}</StatusBadge></td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <button type="button" onClick={() => startEdit(c)} className={smallButton}>Edit</button>
                      <button type="button" disabled={busy===c.slug} onClick={() => void remove(c)} className={smallDangerButton + " ml-2"}>{busy===c.slug ? "..." : "Delete"}</button>
                    </td>
                  </tr>
                ))}
                {!rows.length && <tr><td className="px-5 py-8 text-slate-500" colSpan={6}>No categories found.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
