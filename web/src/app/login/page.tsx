"use client";
// ↑ tells Next.js: this file runs in the BROWSER (it uses state + handlers).
// Without it, React hooks like useState would crash.

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation"; // client-side navigation
import { api, saveSession, ApiError, type SessionUser } from "@/lib/api";
import { Button, Card, ErrorBanner, Input } from "@/components/ui";

type LoginResponse = { user: SessionUser; accessToken: string; refreshToken: string };

export default function LoginPage() {
  // Form state — one useState per piece of data the form owns
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false); // shows spinner, blocks double-submit
  const router = useRouter();

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault(); // stop the browser from doing a full page reload
    setError(null);
    setLoading(true);
    try {
      // Calls POST http://localhost:4000/api/auth/login
      const res = await api<LoginResponse>("/api/auth/login", {
        body: { email, password },
      });
      saveSession(res); // store tokens + user in localStorage
      if (res.user?.role === "admin") {
        router.push("/admin"); // admin goes to admin panel
      } else if (res.user?.plan === "free") {
        router.push("/pricing"); // free users go to pricing first
      } else {
        router.push("/dashboard"); // paid users go to dashboard
      }
    } catch (err) {
      // Show the API's friendly message (e.g. "Invalid email or password")
      setError(err instanceof ApiError ? err.message : "Something went wrong");
    } finally {
      setLoading(false); // runs on BOTH success and failure
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-12">
      <Card>
        <h1 className="text-xl font-semibold text-slate-900 dark:text-white">Welcome back</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Log in to your FlowPilot account
        </p>

        {/* Error banner: only renders when error is set (see ErrorBanner) */}
        <div className="mt-4">
          <ErrorBanner message={error} />
        </div>

        <form onSubmit={onSubmit} className="mt-5 space-y-4">
          <Input
            label="Email"
            type="email"
            value={email}
            onChange={setEmail}        // ← Input calls this with the new value
            placeholder="you@example.com"
            required
            autoComplete="email"
          />
          <Input
            label="Password"
            type="password"
            value={password}
            onChange={setPassword}
            required
            autoComplete="current-password"
          />
          <Button type="submit" loading={loading} className="w-full">
            Log in
          </Button>
        </form>

        <div className="mt-4 flex items-center justify-between text-sm">
          <Link href="/forgot-password" className="text-indigo-600 hover:underline">
            Forgot password?
          </Link>
          <Link href="/signup" className="text-indigo-600 hover:underline">
            Create account
          </Link>
        </div>
      </Card>
    </main>
  );
}
