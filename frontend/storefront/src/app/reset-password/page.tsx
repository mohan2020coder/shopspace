"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { apiErrorMessage, authApi } from "@/lib/api";

const schema = z
  .object({
    new_password: z.string().min(8, "Use at least 8 characters"),
    new_password_confirm: z.string(),
  })
  .refine((values) => values.new_password === values.new_password_confirm, {
    path: ["new_password_confirm"],
    message: "Passwords do not match",
  });

type FormValues = z.infer<typeof schema>;

export default function ResetPasswordPage() {
  const [uid, setUid] = useState<string | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setUid(params.get("uid"));
    setToken(params.get("token"));
  }, []);

  async function onSubmit(values: FormValues) {
    setError(null);
    if (!uid || !token) {
      setError("This reset link is invalid.");
      return;
    }
    try {
      await authApi.confirmPasswordReset({
        uid,
        token,
        new_password: values.new_password,
        new_password_confirm: values.new_password_confirm,
      });
      setDone(true);
    } catch (err) {
      setError(apiErrorMessage(err, "Could not reset your password."));
    }
  }

  if (done) {
    return (
      <div className="mx-auto max-w-md px-6 py-16 text-center">
        <h1 className="text-2xl font-bold">Password updated</h1>
        <p className="mt-3 text-green-700">You can now sign in with your new password.</p>
        <Link href="/login" className="mt-6 inline-block text-brand hover:underline">
          Go to sign in
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md px-6 py-12">
      <h1 className="text-2xl font-bold">Choose a new password</h1>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
        {error && (
          <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
        )}

        <div>
          <label htmlFor="new_password" className="block text-sm font-medium text-slate-700">
            New password
          </label>
          <input
            id="new_password"
            type="password"
            autoComplete="new-password"
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 focus:border-brand focus:outline-none"
            {...register("new_password")}
          />
          {errors.new_password && (
            <p className="mt-1 text-sm text-red-600">{errors.new_password.message}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="new_password_confirm"
            className="block text-sm font-medium text-slate-700"
          >
            Confirm new password
          </label>
          <input
            id="new_password_confirm"
            type="password"
            autoComplete="new-password"
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 focus:border-brand focus:outline-none"
            {...register("new_password_confirm")}
          />
          {errors.new_password_confirm && (
            <p className="mt-1 text-sm text-red-600">
              {errors.new_password_confirm.message}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full rounded-md bg-brand px-4 py-2 font-medium text-white hover:bg-brand-dark disabled:opacity-60"
        >
          {isSubmitting ? "Saving…" : "Set new password"}
        </button>
      </form>
    </div>
  );
}
