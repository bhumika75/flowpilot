"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, getAccessToken } from "@/lib/api";
import { Button } from "@/components/ui";

interface Website {
  _id: string;
  url: string;
  normalizedUrl: string;
  title: string;
  plan: string;
  status: string;
  lastRun?: string;
  createdAt: string;
}

interface WebsitesResponse {
  websites: Website[];
}

export default function WebsitesPage() {
  const [websites, setWebsites] = useState<Website[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function fetchWebsites() {
    try {
      const token = await getAccessToken();
      const res: WebsitesResponse = await api("/api/websites", {
        method: "GET",
        token,
      });
      setWebsites(res.websites || []);
    } catch {
      setError("Failed to load websites");
    } finally {
      setLoading(false);
    }
  }

  async function deleteWebsite(id: string) {
    if (!window.confirm("Delete this website?")) return;
    try {
      const token = await getAccessToken();
      await api(`/api/websites/${id}`, {
        method: "DELETE",
        token,
      });
      setWebsites((prev) => prev.filter((w) => w._id !== id));
    } catch {
      setError("Failed to delete website");
    }
  }

  useEffect(() => {
    /* eslint-disable-next-line react-hooks/set-state-in-effect */
    fetchWebsites();
  }, []);

  if (loading) {
    return (
      <main className="mx-auto flex w-full max-w-4xl flex-1 px-4 py-12">
        <div className="flex items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
          <span className="ml-3 text-slate-500">Loading websites…</span>
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="mx-auto flex w-full max-w-4xl flex-1 px-4 py-12">
        <div className="text-center">
          <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
            Error
          </h2>
          <p className="text-red-500">{error}</p>
          <Button onClick={() => window.location.reload()} className="mt-4">
            Retry
          </Button>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 py-12">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">
            My Websites
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Manage your audited websites
          </p>
        </div>
        <Link href="/websites/add">
          <Button>Add Website</Button>
        </Link>
      </div>

      {websites.length === 0 ? (
        <div className="mt-8 flex flex-col items-center py-10 text-center">
          <span className="text-4xl">🌐</span>
          <h2 className="mt-3 font-medium text-slate-900 dark:text-white">
            No websites yet
          </h2>
          <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
            Add your first website and FlowPilot will start auditing it on your
            plan&apos;s schedule.
          </p>
          <Link href="/websites/add" className="mt-5">
            <Button>Add Your First Website</Button>
          </Link>
        </div>
      ) : (
        <div className="mt-8 rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b bg-slate-50 dark:bg-slate-800">
                <th className="px-4 py-3 font-medium text-slate-600 dark:text-slate-300">
                  Website
                </th>
                <th className="px-4 py-3 font-medium text-slate-600 dark:text-slate-300">
                  Status
                </th>
                <th className="px-4 py-3 font-medium text-slate-600 dark:text-slate-300">
                  Last Audit
                </th>
                <th className="px-4 py-3 font-medium text-slate-600 dark:text-slate-300">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {websites.map((website) => (
                <tr key={website._id} className="border-b hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <td className="px-4 py-3">
                    <Link href={`/websites/${website._id}`} className="font-medium text-indigo-600 hover:underline dark:text-indigo-400">
                      {website.url}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      website.status === "active"
                        ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
                        : "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400"
                    }`}>
                      {website.status.charAt(0).toUpperCase() + website.status.slice(1)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-500 dark:text-slate-400">
                    {website.lastRun ? "Recent" : "—"}
                  </td>
                  <td className="px-4 py-3">
                    <Link href={`/websites/${website._id}`} className="text-sm text-indigo-600 hover:underline dark:text-indigo-400">
                      View
                    </Link>
                    <button
                      onClick={() => deleteWebsite(website._id)}
                      className="ml-3 text-sm text-red-500 hover:underline dark:text-red-400"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}