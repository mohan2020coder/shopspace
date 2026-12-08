import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useEffect, useState } from "react";

import { apiErrorMessage, sellersApi } from "../lib/api";
import type { SellerStoreInput } from "../lib/types";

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
      <div className="mx-auto max-w-3xl px-6 py-10 text-sm text-slate-500">
        Loading store…
      </div>
    );
  }

  if (profileQuery.isError) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-10">
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {apiErrorMessage(profileQuery.error)}
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-6 py-10">
      <h1 className="text-3xl font-bold">Store profile</h1>
      <p className="mt-1 text-slate-600">
        This is the storefront customers see when they visit your shop.
      </p>

      {profileQuery.data && profileQuery.data.status !== "approved" && (
        <p className="mt-4 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Store status is <strong>{profileQuery.data.status}</strong>. Only
          approved stores can publish products.
        </p>
      )}

      <form
        onSubmit={handleSubmit}
        className="mt-6 space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        {error && (
          <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}
        {notice && (
          <p className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-700">
            {notice}
          </p>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="font-medium text-slate-700">Store name</span>
            <input
              required
              value={form.store_name}
              onChange={(event) => update("store_name", event.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 focus:border-brand focus:outline-none"
            />
          </label>
          <label className="block text-sm">
            <span className="font-medium text-slate-700">Store slug</span>
            <input
              required
              value={form.slug}
              onChange={(event) => update("slug", event.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-brand focus:outline-none"
            />
            <span className="mt-1 block text-xs text-slate-500">
              Used in your public store URL.
            </span>
          </label>
          <label className="block text-sm">
            <span className="font-medium text-slate-700">Support email</span>
            <input
              type="email"
              value={form.support_email}
              onChange={(event) => update("support_email", event.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 focus:border-brand focus:outline-none"
            />
          </label>
          <label className="block text-sm">
            <span className="font-medium text-slate-700">Phone</span>
            <input
              value={form.phone}
              onChange={(event) => update("phone", event.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 focus:border-brand focus:outline-none"
            />
          </label>
        </div>

        <label className="block text-sm">
          <span className="font-medium text-slate-700">Tagline</span>
          <input
            value={form.tagline}
            maxLength={200}
            onChange={(event) => update("tagline", event.target.value)}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 focus:border-brand focus:outline-none"
          />
        </label>

        <label className="block text-sm">
          <span className="font-medium text-slate-700">Logo URL</span>
          <input
            type="url"
            value={form.logo_url}
            onChange={(event) => update("logo_url", event.target.value)}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 focus:border-brand focus:outline-none"
          />
        </label>

        <label className="block text-sm">
          <span className="font-medium text-slate-700">Description</span>
          <textarea
            rows={5}
            value={form.description}
            onChange={(event) => update("description", event.target.value)}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 focus:border-brand focus:outline-none"
          />
        </label>

        <button
          type="submit"
          disabled={saving}
          className="rounded-md bg-brand px-4 py-2 font-medium text-white hover:bg-brand-dark disabled:opacity-60"
        >
          {saving ? "Saving…" : "Save changes"}
        </button>
      </form>
    </div>
  );
}
