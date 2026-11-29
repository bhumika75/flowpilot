"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, clearSession, getSession, type SessionUser } from "@/lib/api";
import { Button, Card, Spinner } from "@/components/ui";

// Placeholder dashboard — Phase 2+ will add plans, websites and run history.
// It already demonstrates the three states the assignment requires:
// loading (spinner), empty (no websites yet), and auth-gated.
export default function DashboardPage() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [checking, setChecking] = useState(true);
  const router = useRouter();

  useEffect(() => {
    // localStorage cannot be read during server rendering, so the session can
    // only be loaded after hydration — the standard auth-check-on-mount pattern.
    /* eslint-disable react-hooks/set-state-in-effect */
    const session = getSession();
    if (!session) {
      router.replace("/login"); // no session → bounce to login
      return;
    }
    setUser(session.user);
    // Redirect based on role and plan
    if (session.user.role === "admin") {
      router.replace("/admin"); // admins go to admin panel
    } else if (session.user.plan === "free") {
      router.replace("/pricing"); // free users go to pricing first
    } else {
      setChecking(false); // paid users stay on dashboard
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [router]);

  async function onLogout() {
    const session = getSession();
    try {
      // Tell the server to revoke this refresh token (best effort)
      await api("/api/auth/logout", { body: { refreshToken: session?.refreshToken } });
    } catch {
      /* even if the call fails, we still log out locally */
    }
    clearSession();
    router.replace("/"); // redirect to home page after logout
  }

  if (checking) {
    return (
      <main className="flex flex-1 items-center justify-center">
        <Spinner className="h-6 w-6 text-indigo-600" />
        <span className="ml-3 text-slate-500">Checking your session…</span>
      </main>
    );
  }

  if (!user) return null; // redirecting to /login

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">
            Hi {user.name || user.email}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">{user.email}</p>
        </div>
        <Button variant="secondary" onClick={onLogout} className="w-auto">
          Log out
        </Button>
      </div>

      {/* EMPTY STATE: no websites yet (the assignment requires these everywhere) */}
      <Card className="mt-8">
        <div className="flex flex-col items-center py-10 text-center">
          <span className="text-3xl">🌐</span>
          <h2 className="mt-3 font-medium text-slate-900 dark:text-white">
            No websites yet
          </h2>
          <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
            Add your first website and FlowPilot will start auditing it on your plan&apos;s
            schedule.
          </p>
          <Link href="/websites/add" className="mt-5">
            <Button>Add Your First Website</Button>
          </Link>
        </div>
      </Card>

      <p className="mt-6 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
        <strong>Phase status:</strong> this dashboard is a placeholder. Next up: billing, website
        audit, background jobs and AI suggestions.
      </p>
    </main>
  );
}
