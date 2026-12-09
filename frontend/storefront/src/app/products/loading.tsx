export default function ProductsLoading() {
  return (
    <main className="mx-auto max-w-7xl px-6 py-10">
      <div className="h-3 w-40 animate-pulse rounded bg-slate-200" />
      <div className="mt-4 h-8 w-64 animate-pulse rounded bg-slate-200" />
      <div className="mt-8 grid gap-8 lg:grid-cols-[280px_minmax(0,1fr)]">
        <div className="h-[420px] animate-pulse rounded-2xl bg-slate-200/70" />
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <div
              key={index}
              className="h-72 animate-pulse rounded-2xl bg-slate-200/70"
            />
          ))}
        </div>
      </div>
    </main>
  );
}
