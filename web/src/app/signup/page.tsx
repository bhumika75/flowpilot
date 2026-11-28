"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, saveSession, ApiError, type SessionUser } from "@/lib/api";
import { Button, Card, ErrorBanner, Input } from "@/components/ui";

type SignupResponse = { user: SessionUser; accessToken: string; refreshToken: string };

export default function SignupPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    // Client-side check so the user doesn't wait for a round-trip.
    // The SERVER enforces this too — never trust the client alone.
    if (password.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }

    setLoading(true);
    try {
      const res = await api<SignupResponse>("/api/auth/signup", {
        body: { name, email, password },
      });
      saveSession(res);
      if (res.user?.role === "admin") {
        router.push("/admin"); // admin goes to admin panel
      } else if (res.user?.plan === "free") {
        router.push("/pricing"); // free users go to pricing first
      } else {
        router.push("/dashboard"); // paid users go to dashboard
      }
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
          Create your account
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Free plan — 1 website, daily audits
        </p>

        <div className="mt-4">
          <ErrorBanner message={error} />
        </div>

        <form onSubmit={onSubmit} className="mt-5 space-y-4">
          <Input
            label="Name"
            value={name}
            onChange={setName}
            placeholder="Your name"
            autoComplete="name"
          />
          <Input
            label="Email"
            type="email"
            value={email}
            onChange={setEmail}
            placeholder="you@example.com"
            required
            autoComplete="email"
          />
          <Input
            label="Password"
            type="password"
            value={password}
            onChange={setPassword}
            placeholder="At least 8 characters"
            required
            autoComplete="new-password"
          />
          <Button type="submit" loading={loading} className="w-full">
            Create account
          </Button>
        </form>

        <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
          Already have an account?{" "}
          <Link href="/login" className="text-indigo-600 hover:underline">
            Log in
          </Link>
        </p>
      </Card>
    </main>
  );
}
