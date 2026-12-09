import { stockLabel, stockTone } from "@/lib/format";

export function StockBadge({ status }: { status: string }) {
  return (
    <span
      className={
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset " +
        stockTone(status)
      }
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {stockLabel(status)}
    </span>
  );
}
