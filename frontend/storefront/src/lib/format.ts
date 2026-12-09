export function formatMoney(value: string | number, currency = "INR"): string {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return `${currency} ${value}`;
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: currency || "INR",
      maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

export function discountPercent(
  price: string | number,
  compareAt: string | number | null,
): number | null {
  const current = Number(price);
  const original = Number(compareAt);
  if (!Number.isFinite(current) || !Number.isFinite(original)) return null;
  if (!original || original <= current) return null;
  return Math.round(((original - current) / original) * 100);
}

export function initials(value: string): string {
  const parts = value.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function stockLabel(status: string): string {
  switch (status) {
    case "in_stock":
      return "In stock";
    case "low_stock":
      return "Low stock";
    case "out_of_stock":
      return "Out of stock";
    case "backorder":
      return "On backorder";
    default:
      return "Unavailable";
  }
}

export function stockTone(status: string): string {
  switch (status) {
    case "in_stock":
      return "bg-emerald-50 text-emerald-700 ring-emerald-200";
    case "low_stock":
      return "bg-amber-50 text-amber-700 ring-amber-200";
    case "out_of_stock":
      return "bg-rose-50 text-rose-700 ring-rose-200";
    case "backorder":
      return "bg-sky-50 text-sky-700 ring-sky-200";
    default:
      return "bg-slate-100 text-slate-600 ring-slate-200";
  }
}

export function sellerName(seller: {
  store_name?: string;
  user?: { first_name?: string; last_name?: string; email?: string };
  email?: string;
}): string {
  if (seller.store_name) return seller.store_name;
  const first = seller.user?.first_name?.trim();
  const last = seller.user?.last_name?.trim();
  if (first || last) return `${first ?? ""} ${last ?? ""}`.trim();
  return seller.user?.email ?? seller.email ?? "Seller";
}
