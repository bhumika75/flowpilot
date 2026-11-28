"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import { Button, Card, ErrorBanner, Input, SuccessBanner } from "@/components/ui";

export default function ResetPasswordForm({ token }: { token: string }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }
    setLoading(true);
    try {
      await api("/api/auth/reset-password", { body: { token, password } });
      setDone(true);
      // Clear any old session: the API revokes all sessions on password change.
      if (typeof window !== "undefined") localStorage.removeItem("flowpilot.session");
      setTimeout(() => router.push("/login"), 1500);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  if (!token) {
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-12">
        <Card>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
            Invalid reset link
          </h1>
          <ErrorBanner message="This link is missing its token. Request a new one." />
          <Link href="/forgot-password" className="mt-4 block">
            <Button variant="secondary">Request new link</Button>
          </Link>
        </Card>
      </main>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-12">
      <Card>
        <h1 className="text-xl font-semibold text-slate-900 dark:text-white">Choose a new password</h1>

        <div className="mt-4">
          <ErrorBanner message={error} />
          <SuccessBanner message={done ? "Password updated — redirecting to login…" : null} />
        </div>

        {!done && (
          <form onSubmit={onSubmit} className="mt-5 space-y-4">
            <Input
              label="New password"
              type="password"
              value={password}
              onChange={setPassword}
              placeholder="At least 8 characters"
              required
              autoComplete="new-password"
            />
            <Button type="submit" loading={loading} className="w-full">
              Update password
            </Button>
          </form>
        )}
      </Card>
    </main>
  );
}
