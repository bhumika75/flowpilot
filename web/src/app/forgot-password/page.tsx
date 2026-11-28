"use client";

import { useState } from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import { Button, Card, ErrorBanner, Input, SuccessBanner } from "@/components/ui";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false); // success state → show confirmation
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await api("/api/auth/forgot-password", { body: { email } });
      setSent(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-12">
      <Card>
        <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
          Reset your password
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          We&apos;ll email you a time-limited reset link.
        </p>

        {sent ? (
          /* Success state: the API always answers the same way whether or not
             the email exists (no account enumeration). */
          <div className="mt-5 space-y-4">
            <SuccessBanner message="Check your inbox — if that email has an account, a reset link is on its way." />
            <Link href="/login">
              <Button variant="secondary">Back to login</Button>
            </Link>
          </div>
        ) : (
          <>
            <div className="mt-4">
              <ErrorBanner message={error} />
            </div>
            <form onSubmit={onSubmit} className="mt-5 space-y-4">
              <Input
                label="Email"
                type="email"
                value={email}
                onChange={setEmail}
                placeholder="you@example.com"
                required
                autoComplete="email"
              />
              <Button type="submit" loading={loading} className="w-full">
                Send reset link
              </Button>
            </form>
          </>
        )}

        <p className="mt-4 text-sm">
          <Link href="/login" className="text-indigo-600 hover:underline">
            Back to login
          </Link>
        </p>
      </Card>
    </main>
  );
}
