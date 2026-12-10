import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent, type ReactNode } from "react";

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
  labelText,
  primaryButton,
  secondaryButton,
  smallButton,
  smallDangerButton,
} from "../components/ui";
import {
  apiErrorMessage,
  catalogOptionsApi,
  couponsApi,
  promotionsApi,
  sellersApi,
} from "../lib/api";
import type {
  AdminProduct,
  BrandOption,
  CategoryOption,
  Coupon,
  CouponInput,
  DiscountType,
  Promotion,
  PromotionInput,
  PromotionScope,
  SellerProfile,
} from "../lib/types";

type Tab = "promotions" | "coupons";

interface FormOptions {
  products: AdminProduct[];
  categories: CategoryOption[];
  brands: BrandOption[];
  sellers: SellerProfile[];
}

const scopeLabels: Record<PromotionScope, string> = {
  all: "Entire store",
  product: "Product",
  category: "Category",
  brand: "Brand",
  seller: "Seller",
};

function toLocalInput(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function toIso(value: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function formatWindow(startsAt: string | null, endsAt: string | null): string {
  const format = (value: string) =>
    new Intl.DateTimeFormat("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(value));
  if (!startsAt && !endsAt) return "Always";
  if (startsAt && endsAt) return `${format(startsAt)} - ${format(endsAt)}`;
  if (startsAt) return `From ${format(startsAt)}`;
  return `Until ${format(endsAt as string)}`;
}

function discountLabel(
  type: DiscountType,
  value: string,
  currency = "INR",
): string {
  return type === "percentage"
    ? `${Number(value)}% off`
    : `${formatMoney(value, currency)} off`;
}

function Modal({
  title,
  description,
  onClose,
  children,
}: {
  title: string;
  description: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm sm:items-center">
      <div className="my-6 w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{title}</h2>
            <p className="mt-1 text-xs text-slate-500">{description}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="h-5 w-5"
              aria-hidden="true"
            >
              <path d="m6 6 12 12M18 6 6 18" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

interface PromotionFormState {
  name: string;
  description: string;
  discount_type: DiscountType;
  value: string;
  scope: PromotionScope;
  product: string;
  category: string;
  brand: string;
  seller: string;
  starts_at: string;
  ends_at: string;
  is_active: boolean;
  priority: string;
}

function PromotionForm({
  promotion,
  options,
  onClose,
  onSaved,
}: {
  promotion: Promotion | null;
  options: FormOptions;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [form, setForm] = useState<PromotionFormState>({
    name: promotion?.name ?? "",
    description: promotion?.description ?? "",
    discount_type: promotion?.discount_type ?? "percentage",
    value: promotion?.value ?? "10.00",
    scope: promotion?.scope ?? "all",
    product: promotion?.product ? String(promotion.product) : "",
    category: promotion?.category ? String(promotion.category) : "",
    brand: promotion?.brand ? String(promotion.brand) : "",
    seller: promotion?.seller ? String(promotion.seller) : "",
    starts_at: toLocalInput(promotion?.starts_at ?? null),
    ends_at: toLocalInput(promotion?.ends_at ?? null),
    is_active: promotion?.is_active ?? true,
    priority: String(promotion?.priority ?? 0),
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function setField<K extends keyof PromotionFormState>(
    key: K,
    value: PromotionFormState[K],
  ) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!form.name.trim()) {
      setError("Give the promotion a name.");
      return;
    }
    if (
      form.scope === "product" &&
      !form.product
    ) {
      setError("Select a product for this promotion.");
      return;
    }
    if (form.scope === "category" && !form.category) {
      setError("Select a category for this promotion.");
      return;
    }
    if (form.scope === "brand" && !form.brand) {
      setError("Select a brand for this promotion.");
      return;
    }
    if (form.scope === "seller" && !form.seller) {
      setError("Select a seller for this promotion.");
      return;
    }

    const payload: PromotionInput = {
      name: form.name.trim(),
      description: form.description.trim(),
      discount_type: form.discount_type,
      value: form.value,
      scope: form.scope,
      product: form.scope === "product" ? Number(form.product) : null,
      category: form.scope === "category" ? Number(form.category) : null,
      brand: form.scope === "brand" ? Number(form.brand) : null,
      seller: form.scope === "seller" ? Number(form.seller) : null,
      starts_at: toIso(form.starts_at),
      ends_at: toIso(form.ends_at),
      is_active: form.is_active,
      priority: Number(form.priority) || 0,
    };

    setSaving(true);
    try {
      if (promotion) {
        await promotionsApi.update(promotion.slug, payload);
        onSaved(`${payload.name} was updated.`);
      } else {
        await promotionsApi.create(payload);
        onSaved(`${payload.name} is now live.`);
      }
    } catch (err) {
      setError(apiErrorMessage(err, "Could not save this promotion."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block sm:col-span-2">
          <span className={labelText}>Name</span>
          <input
            value={form.name}
            onChange={(event) => setField("name", event.target.value)}
            className={inputClass}
            placeholder="Summer clearance"
            required
          />
        </label>

        <label className="block sm:col-span-2">
          <span className={labelText}>Description</span>
          <input
            value={form.description}
            onChange={(event) => setField("description", event.target.value)}
            className={inputClass}
            placeholder="Optional note shown only in the admin console"
          />
        </label>

        <label className="block">
          <span className={labelText}>Discount type</span>
          <select
            value={form.discount_type}
            onChange={(event) =>
              setField("discount_type", event.target.value as DiscountType)
            }
            className={inputClass}
          >
            <option value="percentage">Percentage</option>
            <option value="fixed">Fixed amount</option>
          </select>
        </label>

        <label className="block">
          <span className={labelText}>
            Value {form.discount_type === "percentage" ? "(%)" : "(INR)"}
          </span>
          <input
            type="number"
            min="0.01"
            step="0.01"
            max={form.discount_type === "percentage" ? "100" : undefined}
            value={form.value}
            onChange={(event) => setField("value", event.target.value)}
            className={inputClass}
            required
          />
        </label>

        <label className="block">
          <span className={labelText}>Applies to</span>
          <select
            value={form.scope}
            onChange={(event) =>
              setField("scope", event.target.value as PromotionScope)
            }
            className={inputClass}
          >
            <option value="all">Entire store</option>
            <option value="product">Specific product</option>
            <option value="category">Category</option>
            <option value="brand">Brand</option>
            <option value="seller">Seller</option>
          </select>
        </label>

        {form.scope === "product" && (
          <label className="block">
            <span className={labelText}>Product</span>
            <select
              value={form.product}
              onChange={(event) => setField("product", event.target.value)}
              className={inputClass}
              required
            >
              <option value="">Select a product</option>
              {options.products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name} ({product.sku})
                </option>
              ))}
            </select>
          </label>
        )}

        {form.scope === "category" && (
          <label className="block">
            <span className={labelText}>Category</span>
            <select
              value={form.category}
              onChange={(event) => setField("category", event.target.value)}
              className={inputClass}
              required
            >
              <option value="">Select a category</option>
              {options.categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>
        )}

        {form.scope === "brand" && (
          <label className="block">
            <span className={labelText}>Brand</span>
            <select
              value={form.brand}
              onChange={(event) => setField("brand", event.target.value)}
              className={inputClass}
              required
            >
              <option value="">Select a brand</option>
              {options.brands.map((brand) => (
                <option key={brand.id} value={brand.id}>
                  {brand.name}
                </option>
              ))}
            </select>
          </label>
        )}

        {form.scope === "seller" && (
          <label className="block">
            <span className={labelText}>Seller</span>
            <select
              value={form.seller}
              onChange={(event) => setField("seller", event.target.value)}
              className={inputClass}
              required
            >
              <option value="">Select a seller</option>
              {options.sellers.map((seller) => (
                <option key={seller.id} value={seller.user.id}>
                  {seller.store_name} ({seller.user.email})
                </option>
              ))}
            </select>
          </label>
        )}

        <label className="block">
          <span className={labelText}>Starts at</span>
          <input
            type="datetime-local"
            value={form.starts_at}
            onChange={(event) => setField("starts_at", event.target.value)}
            className={inputClass}
          />
        </label>

        <label className="block">
          <span className={labelText}>Ends at</span>
          <input
            type="datetime-local"
            value={form.ends_at}
            onChange={(event) => setField("ends_at", event.target.value)}
            className={inputClass}
          />
        </label>

        <label className="block">
          <span className={labelText}>Priority</span>
          <input
            type="number"
            min="0"
            step="1"
            value={form.priority}
            onChange={(event) => setField("priority", event.target.value)}
            className={inputClass}
          />
        </label>

        <label className="flex items-center gap-2 self-end rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-700">
          <input
            type="checkbox"
            checked={form.is_active}
            onChange={(event) => setField("is_active", event.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-brand focus:ring-brand"
          />
          Active
        </label>
      </div>

      <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
        <button
          type="button"
          onClick={onClose}
          disabled={saving}
          className={secondaryButton}
        >
          Cancel
        </button>
        <button type="submit" disabled={saving} className={primaryButton}>
          {saving ? "Saving..." : promotion ? "Save changes" : "Create promotion"}
        </button>
      </div>
    </form>
  );
}

interface CouponFormState {
  code: string;
  description: string;
  discount_type: DiscountType;
  value: string;
  currency: string;
  min_order_amount: string;
  max_discount_amount: string;
  starts_at: string;
  ends_at: string;
  is_active: boolean;
}

function CouponForm({
  coupon,
  onClose,
  onSaved,
}: {
  coupon: Coupon | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [form, setForm] = useState<CouponFormState>({
    code: coupon?.code ?? "",
    description: coupon?.description ?? "",
    discount_type: coupon?.discount_type ?? "percentage",
    value: coupon?.value ?? "10.00",
    currency: coupon?.currency ?? "INR",
    min_order_amount: coupon?.min_order_amount ?? "0.00",
    max_discount_amount: coupon?.max_discount_amount ?? "",
    starts_at: toLocalInput(coupon?.starts_at ?? null),
    ends_at: toLocalInput(coupon?.ends_at ?? null),
    is_active: coupon?.is_active ?? true,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function setField<K extends keyof CouponFormState>(
    key: K,
    value: CouponFormState[K],
  ) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!form.code.trim()) {
      setError("Enter a coupon code.");
      return;
    }

    const payload: CouponInput = {
      code: form.code.trim(),
      description: form.description.trim(),
      discount_type: form.discount_type,
      value: form.value,
      currency: form.currency.trim().toUpperCase() || "INR",
      min_order_amount: form.min_order_amount || "0.00",
      max_discount_amount: form.max_discount_amount.trim()
        ? form.max_discount_amount
        : null,
      starts_at: toIso(form.starts_at),
      ends_at: toIso(form.ends_at),
      is_active: form.is_active,
    };

    setSaving(true);
    try {
      if (coupon) {
        await couponsApi.update(coupon.id, payload);
        onSaved(`${payload.code} was updated.`);
      } else {
        await couponsApi.create(payload);
        onSaved(`${payload.code} is ready to use.`);
      }
    } catch (err) {
      setError(apiErrorMessage(err, "Could not save this coupon."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className={labelText}>Code</span>
          <input
            value={form.code}
            onChange={(event) => setField("code", event.target.value)}
            className={inputClass}
            placeholder="SAVE10"
            required
          />
        </label>

        <label className="block">
          <span className={labelText}>Currency</span>
          <input
            value={form.currency}
            onChange={(event) => setField("currency", event.target.value)}
            className={inputClass}
            maxLength={3}
            placeholder="INR"
            required
          />
        </label>

        <label className="block sm:col-span-2">
          <span className={labelText}>Description</span>
          <input
            value={form.description}
            onChange={(event) => setField("description", event.target.value)}
            className={inputClass}
            placeholder="Optional note for the admin console"
          />
        </label>

        <label className="block">
          <span className={labelText}>Discount type</span>
          <select
            value={form.discount_type}
            onChange={(event) =>
              setField("discount_type", event.target.value as DiscountType)
            }
            className={inputClass}
          >
            <option value="percentage">Percentage</option>
            <option value="fixed">Fixed amount</option>
          </select>
        </label>

        <label className="block">
          <span className={labelText}>
            Value {form.discount_type === "percentage" ? "(%)" : "(INR)"}
          </span>
          <input
            type="number"
            min="0.01"
            step="0.01"
            max={form.discount_type === "percentage" ? "100" : undefined}
            value={form.value}
            onChange={(event) => setField("value", event.target.value)}
            className={inputClass}
            required
          />
        </label>

        <label className="block">
          <span className={labelText}>Minimum order</span>
          <input
            type="number"
            min="0"
            step="0.01"
            value={form.min_order_amount}
            onChange={(event) =>
              setField("min_order_amount", event.target.value)
            }
            className={inputClass}
          />
        </label>

        <label className="block">
          <span className={labelText}>Maximum discount</span>
          <input
            type="number"
            min="0.01"
            step="0.01"
            value={form.max_discount_amount}
            onChange={(event) =>
              setField("max_discount_amount", event.target.value)
            }
            className={inputClass}
            placeholder="No cap"
          />
        </label>

        <label className="block">
          <span className={labelText}>Starts at</span>
          <input
            type="datetime-local"
            value={form.starts_at}
            onChange={(event) => setField("starts_at", event.target.value)}
            className={inputClass}
          />
        </label>

        <label className="block">
          <span className={labelText}>Ends at</span>
          <input
            type="datetime-local"
            value={form.ends_at}
            onChange={(event) => setField("ends_at", event.target.value)}
            className={inputClass}
          />
        </label>

        <label className="flex items-center gap-2 self-end rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-700 sm:col-span-2">
          <input
            type="checkbox"
            checked={form.is_active}
            onChange={(event) => setField("is_active", event.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-brand focus:ring-brand"
          />
          Active
        </label>
      </div>

      <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
        <button
          type="button"
          onClick={onClose}
          disabled={saving}
          className={secondaryButton}
        >
          Cancel
        </button>
        <button type="submit" disabled={saving} className={primaryButton}>
          {saving ? "Saving..." : coupon ? "Save changes" : "Create coupon"}
        </button>
      </div>
    </form>
  );
}

export default function PromotionsPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>("promotions");
  const [promotionFormOpen, setPromotionFormOpen] = useState(false);
  const [editingPromotion, setEditingPromotion] = useState<Promotion | null>(
    null,
  );
  const [couponFormOpen, setCouponFormOpen] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState<Coupon | null>(null);
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const promotionsQuery = useQuery({
    queryKey: ["admin-promotions"],
    queryFn: promotionsApi.list,
  });
  const couponsQuery = useQuery({
    queryKey: ["admin-coupons"],
    queryFn: couponsApi.list,
  });

  const productsQuery = useQuery({
    queryKey: ["admin-promotion-products"],
    queryFn: catalogOptionsApi.products,
    enabled: promotionFormOpen,
  });
  const categoriesQuery = useQuery({
    queryKey: ["admin-promotion-categories"],
    queryFn: catalogOptionsApi.categories,
    enabled: promotionFormOpen,
  });
  const brandsQuery = useQuery({
    queryKey: ["admin-promotion-brands"],
    queryFn: catalogOptionsApi.brands,
    enabled: promotionFormOpen,
  });
  const sellersQuery = useQuery({
    queryKey: ["admin-promotion-sellers"],
    queryFn: sellersApi.list,
    enabled: promotionFormOpen,
  });

  const promotions = promotionsQuery.data ?? [];
  const coupons = couponsQuery.data ?? [];
  const activePromotions = promotions.filter((item) => item.is_active).length;
  const activeCoupons = coupons.filter((item) => item.is_active).length;

  const options: FormOptions = {
    products: productsQuery.data?.results ?? [],
    categories: categoriesQuery.data ?? [],
    brands: brandsQuery.data ?? [],
    sellers: sellersQuery.data ?? [],
  };

  function openNewPromotion() {
    setEditingPromotion(null);
    setPromotionFormOpen(true);
  }

  function openEditPromotion(promotion: Promotion) {
    setEditingPromotion(promotion);
    setPromotionFormOpen(true);
  }

  function openNewCoupon() {
    setEditingCoupon(null);
    setCouponFormOpen(true);
  }

  function openEditCoupon(coupon: Coupon) {
    setEditingCoupon(coupon);
    setCouponFormOpen(true);
  }

  async function savedPromotion(message: string) {
    setPromotionFormOpen(false);
    setEditingPromotion(null);
    setNotice(message);
    await queryClient.invalidateQueries({ queryKey: ["admin-promotions"] });
  }

  async function savedCoupon(message: string) {
    setCouponFormOpen(false);
    setEditingCoupon(null);
    setNotice(message);
    await queryClient.invalidateQueries({ queryKey: ["admin-coupons"] });
  }

  async function removePromotion(promotion: Promotion) {
    if (
      !window.confirm(
        `Delete "${promotion.name}"? Products will no longer receive this discount.`,
      )
    ) {
      return;
    }
    setPendingKey(`promotion-${promotion.id}`);
    setError(null);
    setNotice(null);
    try {
      await promotionsApi.remove(promotion.slug);
      await queryClient.invalidateQueries({ queryKey: ["admin-promotions"] });
      setNotice(`${promotion.name} was deleted.`);
    } catch (err) {
      setError(apiErrorMessage(err, "Could not delete this promotion."));
    } finally {
      setPendingKey(null);
    }
  }

  async function removeCoupon(coupon: Coupon) {
    if (!window.confirm(`Delete coupon ${coupon.code}?`)) return;
    setPendingKey(`coupon-${coupon.id}`);
    setError(null);
    setNotice(null);
    try {
      await couponsApi.remove(coupon.id);
      await queryClient.invalidateQueries({ queryKey: ["admin-coupons"] });
      setNotice(`${coupon.code} was deleted.`);
    } catch (err) {
      setError(apiErrorMessage(err, "Could not delete this coupon."));
    } finally {
      setPendingKey(null);
    }
  }

  const loading = promotionsQuery.isLoading || couponsQuery.isLoading;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Merchandising"
        title="Promotions"
        description="Automatic product discounts and admin-issued coupon codes. Automatic promotions do not stack; the best matching promotion wins, and coupons apply after product discounts."
        actions={
          <button
            type="button"
            onClick={tab === "promotions" ? openNewPromotion : openNewCoupon}
            className={primaryButton}
          >
            {tab === "promotions" ? "New promotion" : "New coupon"}
          </button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Promotions"
          value={loading ? "-" : promotions.length}
          hint={`${activePromotions} active`}
        />
        <StatCard
          label="Coupons"
          value={loading ? "-" : coupons.length}
          hint={`${activeCoupons} active`}
          tone="emerald"
        />
        <StatCard
          label="Discount mode"
          value="Best price"
          hint="One automatic promotion per product"
          tone="amber"
        />
      </div>

      {notice && (
        <Notice tone="success" title={notice} onDismiss={() => setNotice(null)}>
          Storefront pricing will reflect the change immediately.
        </Notice>
      )}
      {error && (
        <Notice
          tone="error"
          title="Could not update promotions"
          onDismiss={() => setError(null)}
        >
          {error}
        </Notice>
      )}

      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
        {(["promotions", "coupons"] as Tab[]).map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setTab(value)}
            className={
              "rounded-xl px-4 py-2 text-sm font-semibold capitalize transition " +
              (tab === value
                ? "bg-slate-900 text-white"
                : "text-slate-600 hover:bg-slate-100")
            }
          >
            {value}
            <span
              className={
                "ml-2 rounded-full px-2 py-0.5 text-[11px] " +
                (tab === value
                  ? "bg-white/15 text-white"
                  : "bg-slate-100 text-slate-500")
              }
            >
              {value === "promotions" ? promotions.length : coupons.length}
            </span>
          </button>
        ))}
      </div>

      {(promotionsQuery.isError || couponsQuery.isError) && (
        <ErrorPanel
          message={apiErrorMessage(
            promotionsQuery.error ?? couponsQuery.error,
            "Could not load promotions.",
          )}
          onRetry={() => {
            void promotionsQuery.refetch();
            void couponsQuery.refetch();
          }}
        />
      )}

      {loading && <LoadingPanel label="Loading promotions..." />}

      {!loading && tab === "promotions" && promotionsQuery.data && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {promotions.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-[11px] uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Promotion</th>
                    <th className="px-5 py-3 font-semibold">Discount</th>
                    <th className="px-5 py-3 font-semibold">Window</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 text-right font-semibold">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {promotions.map((promotion) => {
                    const busy = pendingKey === `promotion-${promotion.id}`;
                    return (
                      <tr
                        key={promotion.id}
                        className="transition hover:bg-slate-50/70"
                      >
                        <td className="px-5 py-3.5">
                          <div className="font-semibold text-slate-900">
                            {promotion.name}
                          </div>
                          <div className="mt-0.5 text-xs text-slate-500">
                            {scopeLabels[promotion.scope]} /{" "}
                            {promotion.target_label}
                          </div>
                          {promotion.description && (
                            <div className="mt-1 max-w-md truncate text-xs text-slate-400">
                              {promotion.description}
                            </div>
                          )}
                        </td>
                        <td className="px-5 py-3.5 font-semibold text-slate-900">
                          {discountLabel(
                            promotion.discount_type,
                            promotion.value,
                          )}
                          <div className="mt-0.5 text-xs font-normal text-slate-400">
                            Priority {promotion.priority}
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-600">
                          {formatWindow(promotion.starts_at, promotion.ends_at)}
                        </td>
                        <td className="px-5 py-3.5">
                          <StatusBadge
                            tone={promotion.is_active ? "emerald" : "slate"}
                          >
                            {promotion.is_active ? "active" : "inactive"}
                          </StatusBadge>
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => openEditPromotion(promotion)}
                              className={smallButton}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => void removePromotion(promotion)}
                              disabled={busy}
                              className={smallDangerButton}
                            >
                              {busy ? "Deleting..." : "Delete"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-6">
              <EmptyState
                title="No promotions yet"
                description="Create a promotion to discount products by store, category, brand, seller, or a single product."
                action={
                  <button
                    type="button"
                    onClick={openNewPromotion}
                    className={primaryButton}
                  >
                    Create a promotion
                  </button>
                }
              />
            </div>
          )}
        </div>
      )}

      {!loading && tab === "coupons" && couponsQuery.data && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {coupons.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-[11px] uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Coupon</th>
                    <th className="px-5 py-3 font-semibold">Discount</th>
                    <th className="px-5 py-3 font-semibold">Minimum order</th>
                    <th className="px-5 py-3 font-semibold">Window</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 text-right font-semibold">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {coupons.map((coupon) => {
                    const busy = pendingKey === `coupon-${coupon.id}`;
                    return (
                      <tr
                        key={coupon.id}
                        className="transition hover:bg-slate-50/70"
                      >
                        <td className="px-5 py-3.5">
                          <div className="font-mono font-semibold text-slate-900">
                            {coupon.code}
                          </div>
                          {coupon.description && (
                            <div className="mt-0.5 max-w-xs truncate text-xs text-slate-500">
                              {coupon.description}
                            </div>
                          )}
                        </td>
                        <td className="px-5 py-3.5 font-semibold text-slate-900">
                          {discountLabel(
                            coupon.discount_type,
                            coupon.value,
                            coupon.currency,
                          )}
                          {coupon.max_discount_amount && (
                            <div className="mt-0.5 text-xs font-normal text-slate-400">
                              Cap{" "}
                              {formatMoney(
                                coupon.max_discount_amount,
                                coupon.currency,
                              )}
                            </div>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-slate-700">
                          {formatMoney(
                            coupon.min_order_amount,
                            coupon.currency,
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-600">
                          {formatWindow(coupon.starts_at, coupon.ends_at)}
                        </td>
                        <td className="px-5 py-3.5">
                          <StatusBadge
                            tone={coupon.is_active ? "emerald" : "slate"}
                          >
                            {coupon.is_active ? "active" : "inactive"}
                          </StatusBadge>
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => openEditCoupon(coupon)}
                              className={smallButton}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => void removeCoupon(coupon)}
                              disabled={busy}
                              className={smallDangerButton}
                            >
                              {busy ? "Deleting..." : "Delete"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-6">
              <EmptyState
                title="No coupons yet"
                description="Create a coupon code that customers can apply to their cart."
                action={
                  <button
                    type="button"
                    onClick={openNewCoupon}
                    className={primaryButton}
                  >
                    Create a coupon
                  </button>
                }
              />
            </div>
          )}
        </div>
      )}

      {promotionFormOpen && (
        <Modal
          title={editingPromotion ? "Edit promotion" : "New promotion"}
          description="The best matching automatic promotion is applied to each product."
          onClose={() => setPromotionFormOpen(false)}
        >
          <PromotionForm
            promotion={editingPromotion}
            options={options}
            onClose={() => setPromotionFormOpen(false)}
            onSaved={(message) => void savedPromotion(message)}
          />
        </Modal>
      )}

      {couponFormOpen && (
        <Modal
          title={editingCoupon ? "Edit coupon" : "New coupon"}
          description="Coupons apply to the cart after automatic product discounts."
          onClose={() => setCouponFormOpen(false)}
        >
          <CouponForm
            coupon={editingCoupon}
            onClose={() => setCouponFormOpen(false)}
            onSaved={(message) => void savedCoupon(message)}
          />
        </Modal>
      )}
    </div>
  );
}
