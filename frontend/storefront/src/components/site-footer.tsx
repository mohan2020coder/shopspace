import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-slate-200 bg-white">
      <div className="mx-auto grid max-w-7xl gap-10 px-6 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand text-sm font-black text-white">
              SS
            </span>
            <span className="text-lg font-bold tracking-tight text-slate-900">
              ShopSphere
            </span>
          </div>
          <p className="mt-4 max-w-sm text-sm leading-6 text-slate-500">
            A multi-vendor marketplace where independent stores sell side by
            side. Browse the catalog, meet the sellers and find something new.
          </p>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-slate-900">Shop</h3>
          <ul className="mt-3 space-y-2 text-sm text-slate-500">
            <li>
              <Link href="/products" className="hover:text-brand">
                All products
              </Link>
            </li>
            <li>
              <Link href="/products?featured=true" className="hover:text-brand">
                Featured
              </Link>
            </li>
            <li>
              <Link href="/sellers" className="hover:text-brand">
                Marketplace stores
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-slate-900">Account</h3>
          <ul className="mt-3 space-y-2 text-sm text-slate-500">
            <li>
              <Link href="/account" className="hover:text-brand">
                Your account
              </Link>
            </li>
            <li>
              <Link href="/login" className="hover:text-brand">
                Log in
              </Link>
            </li>
            <li>
              <Link href="/register" className="hover:text-brand">
                Create an account
              </Link>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-slate-200">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-6 py-5 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} ShopSphere. Built as a learning marketplace.</p>
          <p>Catalog availability and pricing come from each independent seller.</p>
        </div>
      </div>
    </footer>
  );
}
