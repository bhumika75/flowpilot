# DECISIONS.md — FlowPilot

Every deviation from the preferred stack, every mock, and the hardest trade-offs.
Format: **what → why → trade-off**.

---

## Stack summary

| Area | Choice | Status |
|---|---|---|
| Frontend | Next.js (App Router) + Tailwind + TypeScript | as preferred |
| Backend | Node.js + Express (plain JS/ESM), layers `routes → services → data` | as preferred |
| Database | MongoDB + Mongoose (local MongoDB, Atlas M0 for deploy) | as preferred |
| Payments | **Mock billing** (chosen over Stripe) | deviation, see below |
| Background jobs | **node-cron** (chosen over BullMQ) | deviation, see below |
| Website audit | fetch + Cheerio | as preferred |
| AI | **OpenRouter free model** | as preferred |
| Email | **Mocked (console log)** | allowed by spec, see below |

---

## Decision 4: Mock billing instead of Stripe

**What:** Payment processing is implemented via a mock billing provider behind a clean interface, with a fake "Pay" button and same state-sync logic.

**Why:**
- The assessment explicitly permits mock billing ("Any gateway in test mode (Stripe, Razorpay, PayPal sandbox) or a mock").
- No Stripe account needed due to India KYC restrictions — fastest path to a working demo.
- Zero external accounts, zero API keys, zero cost.

**Trade-off:**
- No real payments — the "Pay" button simulates setting the plan in the database.
- Plan limits are enforced server-side (Free can't set hourly schedule, etc.).
- Downgrade behavior (Business → Free: pause all but one website):
  - When a user downgrades to Free, only 1 website remains active (the oldest one).
  - All other websites are paused (status changed to "paused").
  - Paused websites are not audited but their data is preserved.
  - User can reactivate paused websites by upgrading to Pro or Business.
- A clean mock is a respected choice per the assignment PDF; unexplained changes count against you.
- Swapping to Stripe later is a one-file change (update `.env` + routes).

---

## Decision 5: AI suggestions with OpenRouter free model

**What:** After each audit, the report is sent to a free OpenRouter model (meta-llama/llama-3.2-3b-instruct:free) which returns suggestions for SEO, speed, accessibility, and content improvements.

**Why:**
- The assessment requires an AI step after the audit.
- OpenRouter offers free tier models — no paid API key needed.
- The PDF explicitly states: "Any free AI model is fine (for example an OpenRouter key)."

**Trade-off:**
- Free models have rate limits and may be slower than paid models.
- If no OPENROUTER_API_KEY is set, mock AI suggestions are returned (assignment permits mocking).
- AI suggestions are stored with each audit run for the dashboard to display.

---

**What:** Background jobs run on `node-cron` with in-process scheduling instead of a BullMQ queue with Redis.

**Why:**
- The assessment explicitly allows `node-cron` and requires only that the choice be stated.
- No Redis service to run locally, provision, or pay for — one less moving part in a 3-day build.
- The worker is a separate process (`api/src/jobs/runner.js`) started alongside the API, so audits never run inside a request handler, as required.

**Trade-off:**
- We lose BullMQ's built-in retries, backoff, delayed jobs, and crash recovery. We re-implement the essentials ourselves:
  - **Retry with backoff** → explicit retry loop in the job runner (attempts 1/2/3 with 30s/2m/10m waits).
  - **Idempotency** → a unique index on `runKey` (`websiteId + scheduledFor`) plus a `status: 'running'` lock; a crashed run that re-fires hits the same key and is skipped instead of duplicated.
  - **Priority (Business plan)** → each cron tick sorts due websites by plan rank (`business > pro > free`) and audits in that order.
- Single-process only: scaling to multiple instances would double-run schedules. Mitigation documented in the scaling section below.

---

## Decision 2: Email is mocked

**What:** Password-reset emails print to the server console (`[email:mock] ...`) instead of being sent.

**Why:** The spec explicitly permits mocking email ("Email can be mocked. State how."). Mailtrap/Ethereal would need an account for zero benefit in a demo.

**Trade-off:** No real delivery. The reset link is still real, time-limited (30 min), single-use, and stored only as a SHA-256 hash — only the transport is mocked, behind `auth.service.forgotPassword()` so swapping in SMTP later is a one-function change.

---

## Decision 3: Refresh tokens in the response body, not cookies

**What:** Access + refresh tokens are returned as JSON; the SPA stores the refresh token in memory/localStorage and calls `POST /api/auth/refresh`.

**Why:** The frontend runs on `localhost:3000` and the API on `localhost:4000` during development, and the final deploy puts them on different hosts. `SameSite=Strict` cookies do not cross sites, and `HttpOnly` + `SameSite=None; Secure` requires more cookie plumbing than this timeline allows.

**Trade-off:** A stolen refresh token from XSS/localStorage is usable until revoked — this is the single biggest known gap and is recorded in SECURITY.md. The mitigation we do implement: rotation + **reuse detection** (a replayed jti revokes every session on the account), 7-day expiry, and a TTL index so Mongo garbage-collects dead sessions.

---

## The 3 hardest trade-offs

*(to be completed as the build progresses)*

## Idempotency, token rotation, webhook sync

*(to be completed as the build progresses)*

## Scaling to 10k users — first bottleneck

*(to be completed as the build progresses)*
