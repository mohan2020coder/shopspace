import { Link } from "react-router-dom";

export default function UnauthorizedPage() {
  return (
    <div className="mx-auto max-w-md px-6 py-16 text-center">
      <h1 className="text-2xl font-bold">Access denied</h1>
      <p className="mt-3 text-slate-600">
        Your account does not have permission to view the seller portal.
      </p>
      <Link to="/login" className="mt-6 inline-block text-brand hover:underline">
        Sign in with another account
      </Link>
    </div>
  );
}
