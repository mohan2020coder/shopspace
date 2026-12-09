import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Navigate, useNavigate } from "react-router-dom";
import { z } from "zod";

import { useAuth } from "../auth/AuthContext";
import { Notice, inputClass, labelText, primaryButton } from "../components/ui";
import { apiErrorMessage } from "../lib/api";

const schema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

type FormValues = z.infer<typeof schema>;

export default function LoginPage() {
  const { user, loading, login } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  if (!loading && user) {
    return <Navigate to="/" replace />;
  }

  async function onSubmit(values: FormValues) {
    setServerError(null);
    try {
      await login(values.email, values.password);
      navigate("/", { replace: true });
    } catch (error) {
      setServerError(apiErrorMessage(error, "Invalid email or password."));
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 lg:grid lg:grid-cols-2">
      <section className="relative hidden overflow-hidden p-12 lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute -left-24 top-1/3 h-80 w-80 rounded-full bg-brand/30 blur-3xl" />
        <div className="pointer-events-none absolute right-10 bottom-10 h-56 w-56 rounded-full bg-violet-400/10 blur-3xl" />

        <div className="relative flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand text-lg font-black text-white shadow-lg shadow-brand/30">
            S
          </span>
          <div>
            <p className="text-sm font-bold tracking-tight text-white">ShopSphere</p>
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
              Admin console
            </p>
          </div>
        </div>

        <div className="relative max-w-md">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand">
            Marketplace control
          </p>
          <h1 className="mt-4 text-4xl font-black leading-tight tracking-tight text-white">
            Keep the marketplace healthy and trusted.
          </h1>
          <p className="mt-4 text-sm leading-7 text-slate-400">
            Review seller applications, monitor stock across the platform, and
            act quickly when something needs attention.
          </p>
        </div>

        <p className="relative text-xs text-slate-600">
          ShopSphere marketplace · Admin console
        </p>
      </section>

      <section className="flex min-h-screen items-center justify-center bg-slate-50 px-5 py-12 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand text-lg font-black text-white">
              S
            </span>
            <div>
              <p className="text-sm font-bold tracking-tight text-slate-900">
                ShopSphere
              </p>
              <p className="text-[10px] font-medium uppercase tracking-wider text-slate-500">
                Admin console
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm sm:p-8">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">
              Admin sign in
            </h2>
            <p className="mt-1.5 text-sm text-slate-500">
              Restricted to marketplace administrators.
            </p>

            <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
              {serverError && (
                <Notice tone="error" title="Sign in failed">
                  {serverError}
                </Notice>
              )}

              <div>
                <label htmlFor="email" className={labelText}>
                  Email
                </label>
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  className={inputClass}
                  {...register("email")}
                />
                {errors.email && (
                  <p className="mt-1.5 text-xs font-medium text-rose-600">
                    {errors.email.message}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="password" className={labelText}>
                  Password
                </label>
                <input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  className={inputClass}
                  {...register("password")}
                />
                {errors.password && (
                  <p className="mt-1.5 text-xs font-medium text-rose-600">
                    {errors.password.message}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className={primaryButton + " w-full"}
              >
                {isSubmitting ? "Signing in…" : "Sign in"}
              </button>
            </form>
          </div>

          <p className="mt-6 text-center text-xs leading-5 text-slate-500">
            If you need admin access, contact the platform owner.
          </p>
        </div>
      </section>
    </div>
  );
}
