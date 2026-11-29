"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, getAccessToken } from "@/lib/api";
import { Button } from "@/components/ui";

interface AuditResult {
  _id: string;
  url: string;
  overallScore: number;
  categoryScores: Record<string, number>;
  checks: {
    https: boolean;
    statusCode: number;
    responseTimeMs: number;
    pageSizeBytes: number;
    title: string;
    metaDescription: string;
    h1Count: number;
    imageAltRatio: number;
    internalLinksCount: number;
    robotsTxt: boolean;
    sitemapXml: boolean;
    structuredData: boolean;
  };
  issues: string[];
  status: string;
  error?: string;
  createdAt: string;
  aiSuggestions?: string;
  aiSource?: string;
  aiModel?: string;
}

interface WebsiteData {
  _id: string;
  url: string;
  status: string;
  createdAt: string;
  lastRun?: string;
}

export default function WebsiteDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const [websiteId, setWebsiteId] = useState<string>("");
  const [website, setWebsite] = useState<WebsiteData | null>(null);
  const [audits, setAudits] = useState<AuditResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Resolve params promise (Next.js 16 requirement)
  useEffect(() => {
    params.then((p) => setWebsiteId(p.id));
  }, [params]);

  async function fetchWebsite() {
    if (!websiteId) return;
    try {
      const token = await getAccessToken();
      const res: { website: WebsiteData } = await api(`/api/websites/${websiteId}`, {
        method: "GET",
        token,
      });
      setWebsite(res.website);
    } catch {
      setError("Failed to load website");
    } finally {
      setLoading(false);
    }
  }

  async function fetchAudits() {
    if (!websiteId) return;
    try {
      const token = await getAccessToken();
      const res: { audits: AuditResult[] } = await api(`/api/audits?websiteId=${websiteId}`, {
        method: "GET",
        token,
      });
      setAudits(res.audits || []);
    } catch {
      setError("Failed to load audits");
    } finally {
      setLoading(false);
    }
  }

  async function runAudit() {
    if (!websiteId) return;
    setRunning(true);
    setError(null);
    try {
      const token = await getAccessToken();
      const res: { success: boolean; audit?: AuditResult; error?: string } = await api("/api/audits", {
        method: "POST",
        body: { websiteId },
        token,
      });
      if (res.success) {
        const newAudit = res.audit!;
        setAudits((prev) => [newAudit, ...prev]);
      } else {
        setError(res.error || "Audit failed");
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Audit failed");
    } finally {
      setRunning(false);
    }
  }

  useEffect(() => {
    /* eslint-disable-next-line react-hooks/set-state-in-effect */
    fetchWebsite();
    fetchAudits();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [websiteId]);

  if (loading || !websiteId) {
    return (
      <main className="mx-auto flex w-full max-w-4xl flex-1 px-4 py-12">
        <div className="flex items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
          <span className="ml-3 text-slate-500">Loading website…</span>
        </div>
      </main>
    );
  }

  if (!website) {
    return (
      <main className="mx-auto flex w-full max-w-4xl flex-1 px-4 py-12">
        <div className="text-center">
          <h2 className="text-xl font-semibold text-slate-900 dark:text-white">Website not found</h2>
          <Link href="/websites" className="mt-4 inline-block text-indigo-600 hover:underline">
            Back to websites
          </Link>
        </div>
      </main>
    );
  }

  const latestAudit = audits[0];

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 py-12">
      {error && (
        <div role="alert" className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">
            {website.url}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Added {new Date(website.createdAt).toLocaleDateString()}
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/websites" className="px-4 py-2 text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400">
            Back to list
          </Link>
          <Button
            onClick={runAudit}
            loading={running}
            disabled={running}
            className="w-auto"
          >
            Run Audit
          </Button>
        </div>
      </div>

      {/* Latest Audit Score Card */}
      {latestAudit ? (
        <div className="mb-8 rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="text-lg font-medium text-slate-900 dark:text-white">
                Latest Audit Score
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {new Date(latestAudit.createdAt).toLocaleDateString()}
              </p>
            </div>
            <div
              className={`text-3xl font-bold ${latestAudit.overallScore >= 80 ? "text-green-600" : latestAudit.overallScore >= 60 ? "text-amber-600" : "text-red-600"}`}
            >
              {latestAudit.overallScore}/100
            </div>
          </div>

          {/* Category Scores */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {Object.entries(latestAudit.categoryScores || {}).map(([category, score]) => (
              <div key={category} className="rounded-lg border border-slate-200 bg-white p-4 text-center dark:border-slate-800 dark:bg-slate-800">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase">
                  {category}
                </div>
                <div className="text-2xl font-bold text-slate-900 dark:text-white">
                  {score}
                </div>
              </div>
            ))}
          </div>

          {/* Issues */}
          {latestAudit.issues && latestAudit.issues.length > 0 && (
            <div className="mt-4">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-2">
                Issues Found
              </h3>
              <ul className="list-disc list-inside text-sm text-slate-600 dark:text-slate-400 space-y-1">
                {latestAudit.issues.map((issue, i) => (
                  <li key={i}>{issue}</li>
                ))}
              </ul>
            </div>
          )}

          {/* AI Suggestions */}
          {latestAudit.aiSuggestions && (
            <div className="mt-6 rounded-xl border border-indigo-200 bg-indigo-50 px-6 py-4 dark:border-indigo-800 dark:bg-indigo-900/20">
              <h3 className="text-sm font-semibold text-indigo-900 dark:text-indigo-100 mb-3 flex items-center gap-2">
                <span>🤖</span>
                AI Suggestions
                {latestAudit.aiSource === "openrouter" ? (
                  <span className="text-xs bg-indigo-100 text-indigo-600 px-2 py-0.5 rounded uppercase">
                    openrouter
                  </span>
                ) : (
                  <span className="text-xs bg-indigo-100 text-indigo-600 px-2 py-0.5 rounded uppercase">
                    mock
                  </span>
                )}
              </h3>
              <div className="text-sm text-slate-800 dark:text-slate-200 whitespace-pre-line">
                {latestAudit.aiSuggestions}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="mb-8 rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 p-6 flex flex-col items-center">
          <span className="text-4xl mb-2">⏳</span>
          <h2 className="text-lg font-medium text-slate-900 dark:text-white">
            No audits yet
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Run an audit to see your website score
          </p>
        </div>
      )}

      {/* Audit History */}
      {audits.length > 0 && (
        <div className="mb-8 rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="px-4 py-3 border-b border-slate-200 font-medium text-slate-900 dark:text-white dark:border-slate-800">
            Audit History
          </h2>
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/50">
                <th className="px-4 py-3 text-left font-medium text-slate-600 dark:text-slate-300">
                  Date
                </th>
                <th className="px-4 py-3 text-left font-medium text-slate-600 dark:text-slate-300">
                  Score
                </th>
                <th className="px-4 py-3 text-left font-medium text-slate-600 dark:text-slate-300">
                  Status
                </th>
                <th className="px-4 py-3 text-left font-medium text-slate-600 dark:text-slate-300">
                  Pages
                </th>
              </tr>
            </thead>
            <tbody>
              {audits.map((audit) => (
                <tr key={audit._id} className="border-b hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-400">
                    {new Date(audit.createdAt).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3 font-medium">
                    {audit.status === "completed" ? (
                      <span className={`font-bold ${audit.overallScore >= 80 ? "text-green-600" : audit.overallScore >= 60 ? "text-amber-600" : "text-red-600"}`}>
                        {audit.overallScore}
                      </span>
                    ) : (
                      <span className="text-red-500">Failed</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      audit.status === "completed"
                        ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
                        : "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400"
                    }`}>
                      {audit.status.charAt(0).toUpperCase() + audit.status.slice(1)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-400">
                    -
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