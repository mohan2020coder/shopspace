"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { apiErrorMessage, authApi } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

const schema = z.object({
  first_name: z.string().max(150).optional(),
  last_name: z.string().max(150).optional(),
  full_name: z.string().max(200).optional(),
  phone: z.string().max(32).optional(),
});

type FormValues = z.infer<typeof schema>;

export default function AccountPage() {
  const { user, loading, setUser, logout } = useAuth();
  const router = useRouter();
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  useEffect(() => {
    if (user) {
      reset({
        first_name: user.first_name,
        last_name: user.last_name,
        full_name: user.profile?.full_name ?? "",
        phone: user.profile?.phone ?? "",
      });
    }
  }, [user, reset]);

  if (loading) {
    return <p className="mx-auto max-w-2xl px-6 py-12 text-slate-500">Loading account…</p>;
  }
  if (!user) return null;

  async function onSubmit(values: FormValues) {
    setNotice(null);
    setError(null);
    try {
      const updated = await authApi.updateProfile(values);
      setUser(updated);
      setNotice("Profile updated.");
    } catch (err) {
      setError(apiErrorMessage(err, "Could not update your profile."));
    }
  }

  async function resendVerification() {
    setNotice(null);
    setError(null);
    try {
      const result = await authApi.resendVerification();
      setNotice(result.detail);
    } catch (err) {
      setError(apiErrorMessage(err, "Could not resend verification email."));
    }
  }

  async function handleLogout() {
    await logout();
    router.push("/");
  }

  return (
    <div className="mx-auto max-w-2xl px-6 py-12">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold">My account</h1>
          <p className="mt-1 text-sm text-slate-600">{user.email}</p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Logout
        </button>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
        <span className="rounded-full bg-slate-100 px-3 py-1 capitalize">{user.role}</span>
        {user.is_email_verified ? (
          <span className="rounded-full bg-green-100 px-3 py-1 text-green-700">
            Email verified
          </span>
        ) : (
          <span className="flex items-center gap-2">
            <span className="rounded-full bg-amber-100 px-3 py-1 text-amber-700">
              Email not verified
            </span>
            <button
              type="button"
              onClick={resendVerification}
              className="text-brand hover:underline"
            >
              Resend verification
            </button>
          </span>
        )}
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-4" noValidate>
        {notice && (
          <p className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-700">{notice}</p>
        )}
        {error && (
          <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="first_name" className="block text-sm font-medium text-slate-700">
              First name
            </label>
            <input
              id="first_name"
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 focus:border-brand focus:outline-none"
              {...register("first_name")}
            />
          </div>
          <div>
            <label htmlFor="last_name" className="block text-sm font-medium text-slate-700">
              Last name
            </label>
            <input
              id="last_name"
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 focus:border-brand focus:outline-none"
              {...register("last_name")}
            />
          </div>
        </div>

        <div>
          <label htmlFor="full_name" className="block text-sm font-medium text-slate-700">
            Display name
          </label>
          <input
            id="full_name"
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 focus:border-brand focus:outline-none"
            {...register("full_name")}
          />
        </div>

        <div>
          <label htmlFor="phone" className="block text-sm font-medium text-slate-700">
            Phone
          </label>
          <input
            id="phone"
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 focus:border-brand focus:outline-none"
            {...register("phone")}
          />
          {errors.phone && (
            <p className="mt-1 text-sm text-red-600">{errors.phone.message}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="rounded-md bg-brand px-4 py-2 font-medium text-white hover:bg-brand-dark disabled:opacity-60"
        >
          {isSubmitting ? "Saving…" : "Save changes"}
        </button>
      </form>
    </div>
  );
}
