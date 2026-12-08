"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { apiErrorMessage, authApi } from "@/lib/api";

type State = "loading" | "success" | "error";

export default function VerifyEmailPage() {
  const [state, setState] = useState<State>("loading");
  const [message, setMessage] = useState("Verifying your email…");

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("token");
    if (!token) {
      setState("error");
      setMessage("This link is missing a verification token.");
      return;
    }
    authApi
      .verifyEmail(token)
      .then(() => {
        setState("success");
        setMessage("Your email has been verified.");
      })
      .catch((error: unknown) => {
        setState("error");
        setMessage(apiErrorMessage(error, "This verification link is invalid or expired."));
      });
  }, []);

  return (
    <div className="mx-auto max-w-md px-6 py-16 text-center">
      <h1 className="text-2xl font-bold">Email verification</h1>
      <p
        className={
          state === "success"
            ? "mt-4 text-green-700"
            : state === "error"
              ? "mt-4 text-red-700"
              : "mt-4 text-slate-600"
        }
      >
        {message}
      </p>
      <Link href="/login" className="mt-6 inline-block text-brand hover:underline">
        Go to sign in
      </Link>
    </div>
  );
}
