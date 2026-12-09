import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useEffect, useState } from "react";

import {
  ErrorPanel,
  LoadingPanel,
  Notice,
  PageHeader,
  StatusBadge,
  initials,
  inputClass,
  labelText,
  primaryButton,
  sellerStatusTone,
  secondaryButton,
} from "../components/ui";
import { apiErrorMessage, sellersApi } from "../lib/api";
import type { SellerStoreInput } from "../lib/types";

const STOREFRONT_URL =
  import.meta.env.VITE_STOREFRONT_URL ?? "http://localhost:3000";

const emptyStore: SellerStoreInput = {
  store_name: "",
  slug: "",
  tagline: "",
  description: "",
  logo_url: "",
  support_email: "",
  phone: "",
};

export default function StorePage() {
  const queryClient = useQueryClient();
  const profileQuery = useQuery({
    queryKey: ["seller-profile"],
    queryFn: sellersApi.me,
  });

  const [form, setForm] = useState<SellerStoreInput>(emptyStore);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!profileQuery.data) return;
    const store = profileQuery.data;
    setForm({
      store_name: store.store_name,
      slug: store.slug,
      tagline: store.tagline,
      description: store.description,
      logo_url: store.logo_url,
      support_email: store.support_email,
      phone: store.phone,
    });
  }, [profileQuery.data]);

  function update<K extends keyof SellerStoreInput>(
    key: K,
    value: SellerStoreInput[K],
  ) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await sellersApi.updateMe(form);
      queryClient.setQueryData(["seller-profile"], updated);
      setNotice("Store profile saved.");
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  if (profileQuery.isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Storefront"
          title="Store profile"
          description="This is the storefront customers see when they visit your shop."
        />
        <LoadingPanel label="Loading store profile…" />
      </div>
    );
  }

  if (profileQuery.isError) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Storefront"
          title="Store profile"
          description="This is the storefront customers see when they visit your shop."
        />
        <ErrorPanel
          message={apiErrorMessage(profileQuery.error)}
          onRetry={() => void profileQuery.refetch()}
        />
      </div>
    );
  }

  const profile = profileQuery.data;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Storefront"
        title="Store profile"
        description="This is the storefront customers see when they visit your shop. Keep it accurate and welcoming."
        actions={
          profile?.status === "approved" ? (
            <a
              href={`${STOREFRONT_URL}/sellers/${profile.slug}`}
              target="_blank"
              rel="noreferrer"
              className={secondaryButton}
            >
              View public store
            </a>
          ) : undefined
        }
      />

      {profile && profile.status !== "approved" && (
        <Notice tone="warning" title={`Store status: ${profile.status}`}>
          Only approved stores can publish products. You can still update your
          profile while the marketplace team reviews it.
        </Notice>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <form
          onSubmit={handleSubmit}
          className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
        >
          <div className="border-b border-slate-200 bg-slate-50/70 px-6 py-4">
            <h2 className="text-base font-bold tracking-tight text-slate-900">
              Store details
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Customers see this information on your public store page.
            </p>
          </div>

          <div className="space-y-5 p-6">
            {error && (
              <Notice tone="error" title="Could not save your profile">
                {error}
              </Notice>
            )}
            {notice && (
              <Notice tone="success" title={notice} onDismiss={() => setNotice(null)}>
                Your storefront has the latest details.
              </Notice>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className={labelText}>Store name</span>
                <input
                  required
                  value={form.store_name}
                  onChange={(event) => update("store_name", event.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="block">
                <span className={labelText}>Store slug</span>
                <input
                  required
                  value={form.slug}
                  onChange={(event) => update("slug", event.target.value)}
                  className={inputClass + " font-mono"}
                />
                <span className="mt-1.5 block text-xs text-slate-500">
                  Public URL: /sellers/{form.slug || "your-store"}
                </span>
              </label>
              <label className="block">
                <span className={labelText}>Support email</span>
                <input
                  type="email"
                  value={form.support_email}
                  onChange={(event) =>
                    update("support_email", event.target.value)
                  }
                  placeholder="support@yourstore.com"
                  className={inputClass}
                />
              </label>
              <label className="block">
                <span className={labelText}>Phone</span>
                <input
                  value={form.phone}
                  onChange={(event) => update("phone", event.target.value)}
                  placeholder="+91 98765 43210"
                  className={inputClass}
                />
              </label>
            </div>

            <label className="block">
              <span className={labelText}>Tagline</span>
              <input
                value={form.tagline}
                maxLength={200}
                onChange={(event) => update("tagline", event.target.value)}
                placeholder="A short line that sums up your store."
                className={inputClass}
              />
              <span className="mt-1.5 block text-xs text-slate-500">
                {form.tagline.length}/200 characters
              </span>
            </label>

            <label className="block">
              <span className={labelText}>Logo URL</span>
              <input
                type="url"
                value={form.logo_url}
                onChange={(event) => update("logo_url", event.target.value)}
                placeholder="https://example.com/logo.png"
                className={inputClass}
              />
            </label>

            <label className="block">
              <span className={labelText}>Description</span>
              <textarea
                rows={6}
                value={form.description}
                onChange={(event) => update("description", event.target.value)}
                placeholder="Tell customers what you sell, what makes your store different, and how you support buyers."
                className={inputClass}
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 bg-slate-50/70 px-6 py-4">
            <button
              type="submit"
              disabled={saving}
              className={primaryButton}
            >
              {saving ? "Saving…" : "Save changes"}
            </button>
          </div>
        </form>

        <aside className="space-y-4">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="h-20 bg-gradient-to-r from-brand via-sky-500 to-cyan-400" />
            <div className="px-5 pb-5">
              <div className="-mt-8 flex items-end gap-3">
                {form.logo_url ? (
                  <img
                    src={form.logo_url}
                    alt=""
                    className="h-16 w-16 rounded-2xl border-4 border-white object-cover shadow"
                  />
                ) : (
                  <span className="grid h-16 w-16 place-items-center rounded-2xl border-4 border-white bg-brand/10 text-lg font-black text-brand shadow">
                    {initials(form.store_name || "Store")}
                  </span>
                )}
                {profile && (
                  <StatusBadge tone={sellerStatusTone[profile.status]}>
                    {profile.status}
                  </StatusBadge>
                )}
              </div>
              <h3 className="mt-3 truncate text-lg font-bold tracking-tight text-slate-900">
                {form.store_name || "Your store name"}
              </h3>
              <p className="mt-1 line-clamp-2 text-sm text-slate-500">
                {form.tagline || "Your tagline appears here."}
              </p>
              <p className="mt-3 line-clamp-4 text-xs leading-5 text-slate-500">
                {form.description ||
                  "Add a description so customers know what to expect from your store."}
              </p>
              <div className="mt-4 space-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500">
                <p className="truncate">
                  <span className="font-semibold text-slate-700">Email:</span>{" "}
                  {form.support_email || "Not set"}
                </p>
                <p className="truncate">
                  <span className="font-semibold text-slate-700">Phone:</span>{" "}
                  {form.phone || "Not set"}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="text-sm font-bold text-slate-900">
              Store checklist
            </h3>
            <ul className="mt-3 space-y-2.5 text-xs text-slate-500">
              {[
                { done: Boolean(form.store_name.trim()), label: "Store name" },
                { done: Boolean(form.tagline.trim()), label: "Tagline" },
                { done: Boolean(form.description.trim()), label: "Description" },
                { done: Boolean(form.logo_url.trim()), label: "Logo" },
                {
                  done: Boolean(form.support_email.trim() || form.phone.trim()),
                  label: "Support contact",
                },
              ].map((item) => (
                <li key={item.label} className="flex items-center gap-2">
                  <span
                    className={
                      "grid h-4 w-4 place-items-center rounded-full text-[10px] font-bold " +
                      (item.done
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-slate-100 text-slate-400")
                    }
                  >
                    {item.done ? "✓" : "•"}
                  </span>
                  {item.label}
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
