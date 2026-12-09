import { Link } from "react-router-dom";

import { secondaryButton } from "../components/ui";

export default function UnauthorizedPage() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-6 py-16 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-2xl bg-rose-50 text-rose-600">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          className="h-7 w-7"
          aria-hidden="true"
        >
          <path d="M7 10V7a5 5 0 0 1 10 0v3" strokeLinecap="round" />
          <rect x="5" y="10" width="14" height="10" rx="2" />
          <path d="M12 14v2" strokeLinecap="round" />
        </svg>
      </span>
      <h1 className="mt-5 text-2xl font-bold tracking-tight text-slate-900">
        Access denied
      </h1>
      <p className="mt-2 text-sm leading-6 text-slate-500">
        This workspace is only for approved seller accounts. Sign in with a
        seller account, or contact the marketplace team if you need access.
      </p>
      <Link to="/login" className={secondaryButton + " mt-6"}>
        Sign in with another account
      </Link>
    </div>
  );
}
