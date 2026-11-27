"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, getAccessToken } from "@/lib/api";
import { Button } from "@/components/ui";

interface UserRow {
  _id: string;
  email: string;
  name: string;
  role: string;
  plan: string;
  isActive: boolean;
  createdAt: string;
}

interface Stats {
  userCount: number;
  websiteCount: number;
  runCount: number;
  planCounts: Array<{ _id: string; count: number }>;
}

export default function AdminPage() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function fetchStats() {
    try {
      const token = await getAccessToken();
      const res: Stats = await api("/api/admin/stats", { method: "GET", token });
      setStats(res);
    } catch (err) {
      console.error("Failed to fetch stats:", err);
    }
  }

  async function fetchUsers() {
    try {
      const token = await getAccessToken();
      const res: { users: UserRow[] } = await api("/api/admin/users", { method: "GET", token });
      setUsers(res.users || []);
    } catch (err) {
      setError("Failed to load users");
    } finally {
      setLoading(false);
    }
  }

  async function disableUser(userId: string) {
    if (!window.confirm("Are you sure you want to disable this user?")) return;
    try {
      const token = await getAccessToken();
      await api(`/api/admin/users/${userId}/disable`, {
        method: "PATCH",
        token,
      });
      setUsers((prev) =>
        prev.map((u) =>
          u._id === userId ? { ...u, isActive: false } : u
        )
      );
    } catch (err) {
      setError("Failed to disable user");
    }
  }

  useEffect(() => {
    fetchStats();
    fetchUsers();
  }, []);

  if (loading) {
    return (
      <main className="mx-auto flex w-full max-w-6xl flex-1 px-4 py-12">
        <div className="flex items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
          <span className="ml-3 text-slate-500">Loading admin panel…</span>
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="mx-auto flex w-full max-w-6xl flex-1 px-4 py-12">
        <div className="text-center">
          <h2 className="text-xl font-semibold text-slate-900 dark:text-white">Error</h2>
          <p className="text-red-500">{error}</p>
          <Button onClick={() => window.location.reload()} className="mt-4">
            Retry
          </Button>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 px-4 py-12">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">
            Admin Panel
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Manage users and view platform statistics
          </p>
        </div>
        <Link href="/websites" className="px-4 py-2 text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400">
          Back to websites
        </Link>
      </div>

      {/* Stats Cards */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="text-sm font-medium text-slate-500 dark:text-slate-400">Total Users</div>
            <div className="text-2xl font-bold text-slate-900 dark:text-white">{stats.userCount}</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="text-sm font-medium text-slate-500 dark:text-slate-400">Total Websites</div>
            <div className="text-2xl font-bold text-slate-900 dark:text-white">{stats.websiteCount}</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="text-sm font-medium text-slate-500 dark:text-slate-400">Total Audits</div>
            <div className="text-2xl font-bold text-slate-900 dark:text-white">{stats.runCount}</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="text-sm font-medium text-slate-500 dark:text-slate-400">Plans</div>
            <div className="text-2xl font-bold text-slate-900 dark:text-white">
              {stats.planCounts?.length || 0}
            </div>
          </div>
        </div>
      )}

      {/* Users Table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            User Management
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/50">
                <th className="px-4 py-3 text-left font-medium text-slate-600 dark:text-slate-300">
                  Email
                </th>
                <th className="px-4 py-3 text-left font-medium text-slate-600 dark:text-slate-300">
                  Name
                </th>
                <th className="px-4 py-3 text-left font-medium text-slate-600 dark:text-slate-300">
                  Role
                </th>
                <th className="px-4 py-3 text-left font-medium text-slate-600 dark:text-slate-300">
                  Plan
                </th>
                <th className="px-4 py-3 text-left font-medium text-slate-600 dark:text-slate-300">
                  Status
                </th>
                <th className="px-4 py-3 text-left font-medium text-slate-600 dark:text-slate-300">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user._id} className="border-b hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <td className="px-4 py-3 text-slate-900 dark:text-white">{user.email}</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-400">{user.name || "—"}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      user.role === "admin"
                        ? "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400"
                        : "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400"
                    }`}>
                      {user.role.charAt(0).toUpperCase() + user.role.slice(1)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-400">
                    {user.plan.charAt(0).toUpperCase() + user.plan.slice(1)}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      user.isActive
                        ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
                        : "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400"
                    }`}>
                      {user.isActive ? "Active" : "Disabled"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {user.isActive && user.role !== "admin" ? (
                      <button
                        onClick={() => disableUser(user._id)}
                        className="text-xs bg-red-50 hover:bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400 px-3 py-1 rounded"
                      >
                        Disable
                      </button>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </td>
                </tr>
              ))}
              {users.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500 dark:text-slate-400">
                    No users found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Info */}
      <div className="mt-8 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900/40 dark:text-slate-400">
        <p className="font-medium">Admin Notes:</p>
        <ul className="list-disc list-inside mt-1 space-y-1">
          <li>Only users with <code>admin</code> role can access this page.</li>
          <li>Disabled users cannot log in or use the API.</li>
          <li>Admin accounts cannot be disabled.</li>
        </ul>
      </div>
    </main>
  );
}