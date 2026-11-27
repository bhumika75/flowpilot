import Link from "next/link";
import { Button } from "@/components/ui";

const features = [
  {
    title: "Scheduled audits",
    body: "Add a real, live website. A background job crawls it on your plan's schedule — daily, hourly or every 15 minutes.",
  },
  {
    title: "Structured report",
    body: "HTTPS, response time, headings, image alt text, robots.txt, sitemap and structured data — scored 0–100.",
  },
  {
    title: "AI suggestions",
    body: "A free AI model reads the report and tells you exactly what to update for better SEO, speed and accessibility.",
  },
];

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-12">
      <section className="text-center">
        <h1 className="text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl dark:text-white">
          Know what to fix on your website
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-slate-600 dark:text-slate-400">
          FlowPilot audits your site on a schedule and an AI model turns the report into clear,
          prioritized updates.
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link href="/signup" className="w-full sm:w-auto">
            <Button>Start free</Button>
          </Link>
          <Link href="/login" className="w-full sm:w-auto">
            <Button variant="secondary">Log in</Button>
          </Link>
        </div>
      </section>

      <section className="mt-16 grid gap-6 sm:grid-cols-3">
        {features.map((f) => (
          <div
            key={f.title}
            className="rounded-2xl border border-slate-200 bg-white p-6 text-left shadow-sm dark:border-slate-800 dark:bg-slate-900"
          >
            <h2 className="font-semibold text-slate-900 dark:text-white">{f.title}</h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{f.body}</p>
          </div>
        ))}
      </section>
    </main>
  );
}
