import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState, type FormEvent } from "react";
import { ErrorPanel, LoadingPanel, Notice, PageHeader, StatCard, StatusBadge, primaryButton, smallButton, smallDangerButton } from "../components/ui";
import { apiErrorMessage, brandsApi } from "../lib/api";
import type { BrandOption } from "../lib/types";

type FormState = { name:string; slug:string; description:string; logo_url:string; is_active:boolean };
const empty: FormState = { name:"", slug:"", description:"", logo_url:"", is_active:true };

export default function BrandsPage() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin-brands"], queryFn: brandsApi.list });
  const [search,setSearch]=useState(""); const [busy,setBusy]=useState<string|null>(null);
  const [editing,setEditing]=useState<BrandOption|"new"|null>(null); const [form,setForm]=useState<FormState>(empty);
  const [error,setError]=useState<string|null>(null); const [notice,setNotice]=useState<string|null>(null);
  const rows = useMemo(()=>{ const t=search.trim().toLowerCase(); return (q.data??[]).filter(b=>!t||b.name.toLowerCase().includes(t)||b.slug.toLowerCase().includes(t)); },[q.data,search]);
  function startNew(){ setEditing("new"); setForm(empty); setError(null); setNotice(null); }
  function startEdit(b:BrandOption){ setEditing(b); setForm({name:b.name,slug:b.slug,description:b.description??"",logo_url:b.logo_url??"",is_active:b.is_active??true}); setError(null); setNotice(null); }
  function cancel(){ setEditing(null); }
  async function save(e:FormEvent){ e.preventDefault(); const key=editing==="new"?"new":(editing as BrandOption).slug; setBusy(key); setError(null); setNotice(null);
    try { const body={name:form.name.trim(), slug:form.slug.trim()||undefined, description:form.description.trim(), logo_url:form.logo_url.trim(), is_active:form.is_active};
      if(editing==="new"){ await brandsApi.create(body); setNotice(`Brand "${body.name}" created.`);} else { await brandsApi.update((editing as BrandOption).slug, body); setNotice(`Brand "${body.name}" updated.`);} 
      await qc.invalidateQueries({queryKey:["admin-brands"]}); cancel();
    } catch(err){ setError(apiErrorMessage(err)); } finally { setBusy(null); } }
  async function remove(b:BrandOption){ if(!window.confirm(`Delete brand "${b.name}"?`)) return; setBusy(b.slug); setError(null); setNotice(null); try{ await brandsApi.remove(b.slug); await qc.invalidateQueries({queryKey:["admin-brands"]}); setNotice(`Brand "${b.name}" deleted.`);} catch(err){ setError(apiErrorMessage(err)); } finally { setBusy(null);} }

  return (<div className="space-y-6">
    <PageHeader eyebrow="Catalog" title="Brands" description="Create and manage product brands (admin)." actions={<button type="button" onClick={startNew} className={primaryButton}>New brand</button>} />
    <div className="grid gap-4 sm:grid-cols-3"><StatCard label="Brands" value={q.data?.length??0} hint="Total" /><StatCard label="Active" value={(q.data??[]).filter(b=>b.is_active).length} hint="Visible" tone="emerald" /><StatCard label="Inactive" value={(q.data??[]).filter(b=>!b.is_active).length} hint="Hidden" tone="slate" /></div>
    {error && <Notice tone="error" title="Action failed" onDismiss={()=>setError(null)}>{error}</Notice>}
    {notice && <Notice tone="success" title={notice} onDismiss={()=>setNotice(null)}>Saved.</Notice>}
    {editing && (<form onSubmit={save} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
      <div className="text-sm font-semibold text-slate-900">{editing==="new"?"Create brand":`Edit: ${(editing as BrandOption).name}`}</div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-700">Name *</span><input required value={form.name} onChange={e=>setForm({...form,name:e.target.value})} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /></label>
        <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-700">Slug (optional)</span><input value={form.slug} onChange={e=>setForm({...form,slug:e.target.value})} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /></label>
        <label className="block flex items-center gap-2 pt-6"><input type="checkbox" checked={form.is_active} onChange={e=>setForm({...form,is_active:e.target.checked})} /><span className="text-sm text-slate-700">Active</span></label>
        <label className="block sm:col-span-2"><span className="mb-1 block text-xs font-semibold text-slate-700">Description</span><input value={form.description} onChange={e=>setForm({...form,description:e.target.value})} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /></label>
        <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-700">Logo URL</span><input value={form.logo_url} onChange={e=>setForm({...form,logo_url:e.target.value})} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /></label>
      </div>
      <div className="flex gap-2"><button type="submit" disabled={!!busy} className={primaryButton}>{busy?"Saving...":"Save brand"}</button><button type="button" onClick={cancel} className={smallButton}>Cancel</button></div>
    </form>)}
    <input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search brands" className="w-full max-w-xs rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm shadow-sm" />
    {q.isLoading && <LoadingPanel label="Loading brands..." />}
    {q.isError && <ErrorPanel message={apiErrorMessage(q.error)} onRetry={()=>void q.refetch()} />}
    {q.data && (<div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"><div className="overflow-x-auto"><table className="min-w-full divide-y divide-slate-200 text-sm"><thead className="bg-slate-50 text-left text-[11px] uppercase tracking-wide text-slate-500"><tr><th className="px-5 py-3 font-semibold">Brand</th><th className="px-5 py-3 font-semibold">Description</th><th className="px-5 py-3 font-semibold">Active</th><th className="px-5 py-3 text-right font-semibold">Actions</th></tr></thead><tbody className="divide-y divide-slate-100">
      {rows.map(b=>(<tr key={b.id} className="hover:bg-slate-50/70"><td className="px-5 py-3.5"><div className="font-semibold text-slate-900">{b.name}</div><div className="text-xs text-slate-400 font-mono">/{b.slug}</div></td><td className="px-5 py-3.5 text-slate-600">{b.description||"?"}</td><td className="px-5 py-3.5"><StatusBadge tone={b.is_active?"emerald":"slate"}>{b.is_active?"active":"inactive"}</StatusBadge></td><td className="px-5 py-3.5 text-right whitespace-nowrap"><button type="button" onClick={()=>startEdit(b)} className={smallButton}>Edit</button><button type="button" disabled={busy===b.slug} onClick={()=>void remove(b)} className={smallDangerButton+" ml-2"}>{busy===b.slug?"...":"Delete"}</button></td></tr>))}
      {!rows.length && <tr><td className="px-5 py-8 text-slate-500" colSpan={4}>No brands found.</td></tr>}
    </tbody></table></div></div>)}
  </div>);
}
