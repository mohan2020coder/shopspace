import { useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";

import { useAuth } from "../auth/AuthContext";
import { notificationsApi } from "../lib/api";
import type { NotificationItem } from "../lib/types";
import { initials } from "./ui";

type IconName =
  | "dashboard"
  | "analytics"
  | "orders"
  | "payments"
  | "store"
  | "catalog"
  | "inventory"
  | "promotions"
  | "logout";

function Icon({ name, className = "h-5 w-5" }: { name: IconName; className?: string }) {
  const common = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.7,
    className,
    "aria-hidden": true,
  } as const;

  if (name === "analytics") {
    return (
      <svg {...common}>
        <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" strokeLinecap="round" />
      </svg>
    );
  }
  if (name === "payments") {
    return (
      <svg {...common}>
        <rect x="3" y="5" width="18" height="14" rx="2.5" />
        <path d="M3 10h18M7 15h3" strokeLinecap="round" />
      </svg>
    );
  }
  if (name === "store") {
    return (
      <svg {...common}>
        <path d="M4 9h16v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V9Z" strokeLinejoin="round" />
        <path d="M3 9l1.6-4.4A1 1 0 0 1 5.5 4h13a1 1 0 0 1 .9.6L21 9M9 20v-5h6v5" strokeLinejoin="round" />
      </svg>
    );
  }
  if (name === "orders") {
    return (
      <svg {...common}>
        <path d="M5 8h14l-1 12H6L5 8Z" strokeLinejoin="round" />
        <path d="M9 8V6a3 3 0 0 1 6 0v2M9 13h6" strokeLinecap="round" />
      </svg>
    );
  }
  if (name === "catalog") {
    return (
      <svg {...common}>
        <path d="M4 6.5A2.5 2.5 0 0 1 6.5 4H20v16H6.5A2.5 2.5 0 0 1 4 17.5v-11Z" strokeLinejoin="round" />
        <path d="M4 8h16M8 8v12M12 12h4M12 15h4" strokeLinecap="round" />
      </svg>
    );
  }
  if (name === "inventory") {
    return (
      <svg {...common}>
        <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
        <circle cx="7" cy="7" r="1" fill="currentColor" stroke="none" />
        <circle cx="7" cy="12" r="1" fill="currentColor" stroke="none" />
        <circle cx="7" cy="17" r="1" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (name === "promotions") {
    return (
      <svg {...common}>
        <path d="M20 12 12 20 4 12V4h8l8 8Z" strokeLinejoin="round" />
        <circle cx="8.5" cy="8.5" r="1.5" />
      </svg>
    );
  }
  if (name === "logout") {
    return (
      <svg {...common}>
        <path d="M10 5H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h4M15 8l4 4-4 4M9 12h10" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </svg>
  );
}

const links: { to: string; label: string; icon: IconName; end?: boolean }[] = [
  { to: "/", label: "Dashboard", icon: "dashboard", end: true },
  { to: "/analytics", label: "Analytics", icon: "analytics" },
  { to: "/orders", label: "Orders", icon: "orders" },
  { to: "/returns", label: "Returns", icon: "orders" },
  { to: "/commissions", label: "Commissions", icon: "orders" },
  { to: "/payments", label: "Payments", icon: "payments" },
  { to: "/sellers", label: "Sellers", icon: "store" },
  { to: "/products", label: "Catalog", icon: "catalog" },
  { to: "/categories", label: "Categories", icon: "catalog" },
  { to: "/brands", label: "Brands", icon: "catalog" },
  { to: "/inventory", label: "Inventory", icon: "inventory" },
  { to: "/promotions", label: "Promotions", icon: "promotions" },
];

function desktopNav({ isActive }: { isActive: boolean }) {
  return [
    "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition",
    isActive
      ? "bg-brand text-white shadow-sm"
      : "text-slate-400 hover:bg-white/5 hover:text-white",
  ].join(" ");
}

function mobileNav({ isActive }: { isActive: boolean }) {
  return [
    "flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-xs font-semibold transition",
    isActive
      ? "bg-brand text-white"
      : "text-slate-600 hover:bg-slate-100",
  ].join(" ");
}

export function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);
  const email = user?.email ?? "";
  const name =
    [user?.first_name, user?.last_name].filter(Boolean).join(" ") || email;

  async function loadNotifications() {
    try {
      const data = await notificationsApi.list();
      setItems(data.results ?? []);
      setUnread(data.unread_count ?? 0);
    } catch {
      // keep shell usable when notifications are unavailable
    }
  }

  useEffect(() => { void loadNotifications(); }, []);
  useEffect(() => {
    const id = window.setInterval(() => { void loadNotifications(); }, 30000);
    return () => window.clearInterval(id);
  }, []);

  async function markOne(id: number) {
    await notificationsApi.markRead(id);
    setItems((prev) => prev.map((n) => n.id === id ? { ...n, is_read: true, read_at: new Date().toISOString() } : n));
    setUnread((n) => Math.max(0, n - 1));
  }
  async function markAll() {
    await notificationsApi.markAllRead();
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnread(0);
  }

  async function handleLogout() {
    await logout();
    navigate("/login", { replace: true });
  }

  return (
    <div className="min-h-screen bg-slate-50 lg:flex">
      <aside className="hidden border-r border-slate-800 bg-slate-950 lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col">
        <div className="flex items-center gap-3 px-5 py-6">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand text-lg font-black text-white shadow-lg shadow-brand/30">
            S
          </span>
          <div>
            <p className="text-sm font-bold tracking-tight text-white">ShopSphere</p>
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
              Admin console
            </p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-2">
          <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-600">
            Marketplace
          </p>
          {links.map((link) => (
            <NavLink key={link.to} to={link.to} end={link.end} className={desktopNav}>
              <Icon name={link.icon} />
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-slate-800 p-3">
          <div className="flex items-center gap-3 rounded-xl px-2 py-2">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-slate-800 text-xs font-bold text-slate-200">
              {initials(name)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-slate-200">
                {name}
              </p>
              <p className="truncate text-[11px] text-slate-500">{email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-1 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-400 transition hover:bg-white/5 hover:text-white"
          >
            <Icon name="logout" />
            Sign out
          </button>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur lg:hidden">
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand text-sm font-black text-white">
                S
              </span>
              <div>
                <p className="text-sm font-bold leading-tight text-slate-900">
                  ShopSphere
                </p>
                <p className="text-[10px] font-medium uppercase tracking-wider text-slate-500">
                  Admin console
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-600">
                {initials(name)}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Sign out"
                className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
              >
                <Icon name="logout" className="h-4 w-4" />
              </button>
            </div>
          </div>
          <nav className="flex gap-1 overflow-x-auto px-3 pb-3">
            {links.map((link) => (
              <NavLink key={link.to} to={link.to} end={link.end} className={mobileNav}>
                <Icon name={link.icon} className="h-3.5 w-3.5" />
                {link.label}
              </NavLink>
            ))}
          </nav>
        </header>

        <main className="p-4 sm:p-6 lg:p-8">
          <div className="mx-auto w-full max-w-6xl">
            <div className="mb-4 flex items-center justify-end">
              <div className="relative">
                <button type="button" onClick={() => { const next = !open; setOpen(next); if (next) void loadNotifications(); }} className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-4 w-4" aria-hidden="true"><path d="M15 17h5l-1.4-1.4A2 2 0 0 1 18 14.2V11a6 6 0 1 0-12 0v3.2a2 2 0 0 1-.6 1.4L4 17h5m6 0a3 3 0 1 1-6 0" strokeLinecap="round" strokeLinejoin="round"/></svg>
                  Notifications
                  {unread > 0 ? <span className="grid min-w-5 place-items-center rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white">{unread}</span> : null}
                </button>
                {open ? (
                  <div className="absolute right-0 z-40 mt-2 w-[22rem] rounded-2xl border border-slate-200 bg-white p-2 shadow-xl">
                    <div className="flex items-center justify-between px-2 py-1">
                      <p className="text-sm font-semibold text-slate-900">Notifications</p>
                      <button type="button" onClick={() => void markAll()} className="text-xs font-medium text-brand hover:underline">Mark all read</button>
                    </div>
                    <div className="max-h-96 space-y-1 overflow-auto">
                      {items.length === 0 ? <p className="px-2 py-4 text-sm text-slate-500">No notifications yet.</p> : items.slice(0, 12).map((n) => (
                        <button key={n.id} type="button" onClick={() => { if (!n.is_read) void markOne(n.id); }} className={"block w-full rounded-xl px-3 py-2 text-left " + (n.is_read ? "hover:bg-slate-50" : "bg-brand/5 hover:bg-brand/10") }>
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-medium text-slate-900">{n.title}</p>
                            {!n.is_read ? <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-brand" /> : null}
                          </div>
                          {n.body ? <p className="mt-0.5 text-xs text-slate-600">{n.body}</p> : null}
                          <p className="mt-1 text-[11px] text-slate-400">{new Date(n.created_at).toLocaleString()}</p>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
