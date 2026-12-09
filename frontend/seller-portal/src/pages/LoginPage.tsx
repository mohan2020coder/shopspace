import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Navigate, useNavigate } from "react-router-dom";
import { z } from "zod";

import { useAuth } from "../auth/AuthContext";
import {
  Notice,
  inputClass,
  labelText,
  primaryButton,
} from "../components/ui";
import { apiErrorMessage } from "../lib/api";

const schema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

type FormValues = z.infer<typeof schema>;

const benefits = [
  "Publish and edit your catalog",
  "Track live stock and low-stock alerts",
  "Keep your public store profile current",
];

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
        <div className="pointer-events-none absolute -right-16 top-8 h-64 w-64 rounded-full bg-cyan-400/10 blur-3xl" />

        <div className="relative flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand text-lg font-black text-white shadow-lg shadow-brand/30">
            S
          </span>
          <div>
            <p className="text-sm font-bold tracking-tight text-white">ShopSphere</p>
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
              Seller workspace
            </p>
          </div>
        </div>

        <div className="relative max-w-md">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand">
            Grow your store
          </p>
          <h1 className="mt-4 text-4xl font-black leading-tight tracking-tight text-white">
            Everything you need to run your ShopSphere storefront.
          </h1>
          <p className="mt-4 text-sm leading-7 text-slate-400">
            Manage products, keep inventory accurate, and shape the store
            customers see — all from one workspace.
          </p>
          <ul className="mt-8 space-y-3">
            {benefits.map((benefit) => (
              <li key={benefit} className="flex items-center gap-3 text-sm text-slate-300">
                <span className="grid h-6 w-6 place-items-center rounded-full bg-emerald-500/10 text-emerald-400">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    className="h-3.5 w-3.5"
                    aria-hidden="true"
                  >
                    <path d="m5 12 4 4L19 6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
                {benefit}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-slate-600">
          ShopSphere marketplace · Seller portal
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
                Seller workspace
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm sm:p-8">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">
              Seller sign in
            </h2>
            <p className="mt-1.5 text-sm text-slate-500">
              Use the seller account provisioned by the marketplace team.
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
            Need access? Contact the ShopSphere marketplace team to have a
            seller account created for your store.
          </p>
        </div>
      </section>
    </div>
  );
}
