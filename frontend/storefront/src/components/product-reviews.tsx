"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { apiErrorMessage, reviewsApi } from "@/lib/api";
import type { Review } from "@/lib/types";

export function ProductReviews({ productSlug }: { productSlug: string }) {
  const { user } = useAuth();
  const [items, setItems] = useState<Review[]>([]);
  const [summary, setSummary] = useState<{ rating_average: number | null; rating_count: number }>({ rating_average: null, rating_count: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState("");
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    setLoading(true); setError(null);
    try {
      const data = await reviewsApi.list(productSlug);
      setItems(data.results); setSummary(data.summary);
    } catch (e) { setError(apiErrorMessage(e, "Could not load reviews.")); }
    finally { setLoading(false); }
  }

  useEffect(() => { void load(); }, [productSlug]);

  async function submit() {
    if (!user) { setMsg("Sign in to write a review."); return; }
    setSubmitting(true); setMsg(null);
    try {
      await reviewsApi.create(productSlug, { rating, title: title.trim(), comment: comment.trim() });
      setTitle(""); setComment(""); setRating(5); setMsg("Review submitted.");
      await load();
    } catch (e) { setMsg(apiErrorMessage(e, "Could not submit review.")); }
    finally { setSubmitting(false); }
  }

  return (
    <section className="mt-14 border-t border-slate-200 pt-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand">Reviews</p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">Customer reviews</h2>
          <p className="mt-1 text-sm text-slate-500">
            {summary.rating_count > 0 ? `${summary.rating_average?.toFixed(1)} / 5 from ${summary.rating_count} review${summary.rating_count === 1 ? "" : "s"}` : "No reviews yet."}
          </p>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[0.38fr_0.62fr]">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="text-sm font-bold text-slate-900">Write a review</h3>
          <p className="mt-1 text-xs text-slate-500">Verified purchase is shown when you reviewed a delivered order.</p>
          <div className="mt-4 space-y-3">
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-slate-700">Rating</span>
              <select value={rating} onChange={(e)=>setRating(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 px-3 py-2">
                {[5,4,3,2,1].map((n)=><option key={n} value={n}>{n} star{n===1?"":"s"}</option>)}
              </select>
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-slate-700">Title (optional)</span>
              <input value={title} onChange={(e)=>setTitle(e.target.value)} maxLength={120} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-slate-700">Comment (optional)</span>
              <textarea value={comment} onChange={(e)=>setComment(e.target.value)} rows={4} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </label>
            {msg && <p className="text-xs text-slate-600">{msg}</p>}
            <button type="button" disabled={submitting} onClick={()=>void submit()} className="rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-60">{submitting?"Submitting...":"Submit review"}</button>
          </div>
        </div>

        <div className="space-y-3">
          {loading ? <p className="text-sm text-slate-500">Loading reviews...</p> : error ? <p className="text-sm text-rose-600">{error}</p> : items.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-sm text-slate-500">No reviews yet. Be the first to share your experience.</div> : items.map((r) => (
            <article key={r.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-slate-900">{r.user_name}</span>
                {r.is_verified_purchase && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">Verified purchase</span>}
                <span className="ml-auto text-sm font-semibold text-amber-600">{"?".repeat(r.rating)}{"?".repeat(5-r.rating)}</span>
              </div>
              {r.title && <p className="mt-2 font-medium text-slate-900">{r.title}</p>}
              {r.comment && <p className="mt-1 text-sm leading-6 text-slate-600">{r.comment}</p>}
              <p className="mt-2 text-xs text-slate-400">{new Date(r.created_at).toLocaleDateString()}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
