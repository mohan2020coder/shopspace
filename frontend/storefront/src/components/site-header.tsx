"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { notificationsApi } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useCommerce } from "@/lib/commerce-context";
import { initials } from "@/lib/format";
import type { NotificationItem } from "@/lib/types";

const navItems = [
  { href: "/", label: "Home" },
  { href: "/products", label: "Products" },
  { href: "/sellers", label: "Stores" },
  { href: "/orders", label: "Orders" },
];

export function SiteHeader() {
  const { user, loading, logout } = useAuth();
  const { cart, wishlist } = useCommerce();
  const router = useRouter();
  const pathname = usePathname();
  const cartCount = cart?.item_count ?? 0;
  const wishlistCount = wishlist.length;
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);

  async function loadNotifications() {
    if (!user) { setItems([]); setUnread(0); return; }
    try {
      const data = await notificationsApi.list();
      setItems(data.results ?? []);
      setUnread(data.unread_count ?? 0);
    } catch {}
  }
  useEffect(() => { void loadNotifications(); }, [user?.id]);
  useEffect(() => {
    if (!user) return;
    const id = window.setInterval(() => { void loadNotifications(); }, 30000);
    return () => window.clearInterval(id);
  }, [user?.id]);
  async function markOne(id: number) {
    await notificationsApi.markRead(id);
    setItems((prev) => prev.map((n) => n.id === id ? { ...n, is_read: true, read_at: new Date().toISOString() } : n));
    setUnread((n) => Math.max(0, n - 1));
  }
  async function markAll() { await notificationsApi.markAllRead(); setItems((p)=>p.map((n)=>({...n,is_read:true}))); setUnread(0); }

  async function handleLogout() {
    await logout();
    router.push("/");
  }

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand text-sm font-black text-white shadow-sm">
            SS
          </span>
          <span className="hidden text-lg font-bold tracking-tight text-slate-900 sm:block">
            ShopSphere
          </span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {navItems.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={
                  "rounded-lg px-3 py-2 text-sm font-medium transition " +
                  (active
                    ? "bg-brand/10 text-brand"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900")
                }
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <form
          action="/products"
          method="get"
          className="ml-auto hidden max-w-sm flex-1 items-center lg:flex"
        >
          <div className="relative w-full">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" strokeLinecap="round" />
            </svg>
            <input
              name="q"
              type="search"
              placeholder="Search products"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm outline-none transition focus:border-brand focus:bg-white focus:ring-2 focus:ring-brand/15"
            />
          </div>
        </form>

        <div className="ml-auto flex items-center gap-1.5 lg:ml-0">
          <Link
            href="/wishlist"
            aria-label={`Wishlist${wishlistCount ? `, ${wishlistCount} items` : ""}`}
            className="relative grid h-9 w-9 place-items-center rounded-xl text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              className="h-5 w-5"
              aria-hidden="true"
            >
              <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1L12 21l7.7-7.6 1.1-1a5.5 5.5 0 0 0 0-7.8Z" />
            </svg>
            {wishlistCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                {wishlistCount > 99 ? "99+" : wishlistCount}
              </span>
            )}
          </Link>
          <Link
            href="/cart"
            aria-label={`Cart${cartCount ? `, ${cartCount} items` : ""}`}
            className="relative grid h-9 w-9 place-items-center rounded-xl text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              className="h-5 w-5"
              aria-hidden="true"
            >
              <path d="M3 4h2l2.2 10.2a2 2 0 0 0 2 1.6h7.9a2 2 0 0 0 2-1.6L21 7H6" />
              <circle cx="10" cy="20" r="1.4" />
              <circle cx="18" cy="20" r="1.4" />
            </svg>
            {cartCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-brand px-1 text-[10px] font-bold text-white">
                {cartCount > 99 ? "99+" : cartCount}
              </span>
            )}
          </Link>
          {user ? (
            <div className="relative">
              <button
                type="button"
                aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
                onClick={() => { const next = !open; setOpen(next); if (next) void loadNotifications(); }}
                className="relative grid h-9 w-9 place-items-center rounded-xl text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5" aria-hidden="true">
                  <path d="M15 17h5l-1.4-1.4A2 2 0 0 1 18 14.2V11a6 6 0 1 0-12 0v3.2a2 2 0 0 1-.6 1.4L4 17h5m6 0a3 3 0 1 1-6 0" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                {unread > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">{unread > 99 ? "99+" : unread}</span>}
              </button>
              {open ? (
                <div className="absolute right-0 z-50 mt-2 w-[22rem] rounded-2xl border border-slate-200 bg-white p-2 shadow-xl">
                  <div className="flex items-center justify-between px-2 py-1">
                    <p className="text-sm font-semibold text-slate-900">Notifications</p>
                    <button type="button" onClick={() => void markAll()} className="text-xs font-medium text-brand hover:underline">Mark all read</button>
                  </div>
                  <div className="max-h-96 space-y-1 overflow-auto">
                    {items.length === 0 ? <p className="px-2 py-4 text-sm text-slate-500">No notifications yet.</p> : items.slice(0, 12).map((n) => (
                      <button key={n.id} type="button" onClick={() => { if (!n.is_read) void markOne(n.id); }} className={"block w-full rounded-xl px-3 py-2 text-left " + (n.is_read ? "hover:bg-slate-50" : "bg-brand/5 hover:bg-brand/10")}>
                        <div className="flex items-start justify-between gap-2"><p className="text-sm font-medium text-slate-900">{n.title}</p>{!n.is_read ? <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-brand" /> : null}</div>
                        {n.body ? <p className="mt-0.5 text-xs text-slate-600">{n.body}</p> : null}
                        <p className="mt-1 text-[11px] text-slate-400">{new Date(n.created_at).toLocaleString()}</p>
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}
          <span className="mx-0.5 hidden h-6 w-px bg-slate-200 sm:block" />
          {loading ? (
            <span className="h-9 w-24 animate-pulse rounded-lg bg-slate-100" />
          ) : user ? (
            <>
              <Link
                href="/account"
                className="hidden items-center gap-2 rounded-xl border border-slate-200 px-2.5 py-1.5 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 sm:flex"
              >
                <span className="grid h-6 w-6 place-items-center rounded-full bg-brand/10 text-[11px] font-bold text-brand">
                  {initials(user.first_name || user.last_name || user.email)}
                </span>
                <span className="max-w-[9rem] truncate">{user.email}</span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-xl px-3 py-2 text-sm font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
              >
                Log out
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-xl px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
              >
                Log in
              </Link>
              <Link
                href="/register"
                className="rounded-xl bg-brand px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-dark"
              >
                Sign up
              </Link>
            </>
          )}
        </div>
      </div>

      <div className="border-t border-slate-200/70 px-4 pb-3 pt-2 md:hidden">
        <nav className="flex items-center gap-1 overflow-x-auto">
          {navItems.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={
                  "whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium " +
                  (active
                    ? "bg-brand/10 text-brand"
                    : "text-slate-600 hover:bg-slate-100")
                }
              >
                {item.label}
              </Link>
            );
          })}
          <form action="/products" method="get" className="ml-auto min-w-[9rem] flex-1">
            <input
              name="q"
              type="search"
              placeholder="Search"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm outline-none focus:border-brand focus:bg-white"
            />
          </form>
        </nav>
      </div>
    </header>
  );
}
