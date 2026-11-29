"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, getAccessToken } from "@/lib/api";
import { Button, Card, ErrorBanner, Input } from "@/components/ui";

interface WebsiteResponse {
  website: {
    _id: string;
    url: string;
  };
}

export default function AddWebsitePage() {
  const [url, setUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const token = await getAccessToken();
      const res: WebsiteResponse = await api("/api/websites", {
        method: "POST",
        body: { url },
        token,
      });

      if (res.website) {
        router.push("/websites");
      } else {
        setError("Failed to add website");
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      console.error("Add website error:", err);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-12">
      <Card>
        <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
          Add Website
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Enter a real, live website URL to audit
        </p>

        <div className="mt-4">
          <ErrorBanner message={error} />
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <Input
            label="Website URL"
            type="url"
            value={url}
            onChange={setUrl}
            placeholder="https://example.com"
            required
            autoComplete="url"
          />
          <p className="text-xs text-slate-500 dark:text-slate-400">
            We&apos;ll validate that the site exists before adding it.
          </p>
          <Button type="submit" loading={loading} className="w-full">
            Add Website
          </Button>
        </form>

        <p className="mt-4 text-sm text-center">
          <Link href="/websites" className="text-indigo-600 hover:underline">
            Back to websites list
          </Link>
        </p>
      </Card>
    </main>
  );
}