import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex max-w-2xl flex-col items-center px-6 py-24 text-center">
      <p className="text-sm font-bold uppercase tracking-[0.2em] text-brand">
        404
      </p>
      <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
        We could not find that page
      </h1>
      <p className="mt-2 max-w-md text-sm leading-6 text-slate-500">
        The product or store may have been removed, renamed or is no longer
        visible in the marketplace.
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <Link
          href="/products"
          className="rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-dark"
        >
          Browse products
        </Link>
        <Link
          href="/sellers"
          className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          Browse stores
        </Link>
      </div>
    </main>
  );
}
