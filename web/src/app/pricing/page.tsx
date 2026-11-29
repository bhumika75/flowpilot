"use client";

import { useRouter } from "next/navigation";
import { api, getAccessToken, getSession, saveSession, ApiError } from "@/lib/api";

type PlanInfo = { name: string };

export default function PricingPage() {
  const router = useRouter();

  async function handleSelectPlan(planName: string) {
    try {
      const token = await getAccessToken();

      // If no valid token, redirect to login
      if (!token) {
        router.push("/login");
        return;
      }

      const res: { success: boolean; error?: string; plan?: PlanInfo } = await api(
        "/api/billing/checkout",
        {
          method: "POST",
          body: { planName },
          token,
        }
      );
      console.log("Checkout response:", res);
      if (res.success) {
        // Update localStorage session with the new plan so dashboard
        // doesn't bounce back to /pricing with the stale "free" plan
        const session = getSession();
        if (session && res.plan) {
          saveSession({
            ...session,
            user: { ...session.user, plan: res.plan.name.toLowerCase() },
          });
        }
        router.push("/dashboard");
      } else {
        alert("Error: " + (res.error || "Failed to select plan"));
      }
    } catch (err: unknown) {
      // 401 = session expired, redirect to login
      if (err instanceof ApiError && err.status === 401) {
        router.push("/login");
        return;
      }
      alert("Something went wrong. Please try again.");
      console.error("Select plan error:", err);
    }
  }

  const plans = [
    {
      title: "Free",
      price: "Free",
      features: [
        "1 website",
        "Daily audits",
        "AI suggestions: No (audit report only)",
      ],
    },
    {
      title: "Pro",
      price: "$19/mo",
      features: [
        "10 websites",
        "Hourly audits",
        "AI suggestions: Yes",
      ],
    },
    {
      title: "Business",
      price: "$99/mo",
      features: [
        "Unlimited websites",
        "Every 15 min audits",
        "AI suggestions: Yes + priority in job queue",
      ],
    },
  ];

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-12">
      <section className="text-center">
        <h1 className="text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl dark:text-white">
          Choose your plan
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-slate-600 dark:text-slate-400">
          Select a plan to get started with FlowPilot. All plans include a free trial.
        </p>
      </section>

      <section className="mt-10 grid gap-4 sm:grid-cols-3">
        {plans.map((plan) => (
          <div
            key={plan.title}
            className="cursor-pointer rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 hover:border-indigo-500 hover:shadow-lg transition-all"
            onClick={() => handleSelectPlan(plan.title)}
          >
            <div className="mb-3">
              <span className="text-3xl font-bold">{plan.price}</span>
            </div>
            <h2 className="text-xl font-medium text-slate-900 dark:text-white">{plan.title}</h2>
            <ul className="mt-2 space-y-1 text-sm text-slate-600 dark:text-slate-400">
              {plan.features.map((feature) => (
                <li key={feature} className="flex items-start">
                  <span className="text-indigo-600 flex-shrink-0">
                    <svg
                      className="h-3.5 w-3.5"
                      viewBox="0 0 24 24"
                      fill="currentColor"
                    >
                      <path
                        d="M9 12l2 2 4-4m5.618-4.016L9 3v12m3 0vhL15 3m0 12v-3m-3.182-4.016L15 12l2.05-2.05m3.696 3.696-2.05 2.05L9 15l-2.05 2.05"
                      />
                    </svg>
                  </span>
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>
    </main>
  );
}