# FlowPilot

Subscription SaaS: add your website, a scheduled background job audits it, a free AI model reads the audit report and tells you what to update.

## Stack

- **Frontend:** Next.js (App Router) + Tailwind (`web/`)
- **Backend:** Node.js + Express, layered routes → services → data (`api/`)
- **Database:** MongoDB + Mongoose
- **Jobs:** node-cron (worker process)
- **Payments:** Mock billing (selected over Stripe due to India KYC restrictions; assignment permits mock as documented in DECISIONS.md)
- **AI:** OpenRouter free model

## Run locally (under 10 minutes)

### Prerequisites

- Node.js 20+
- MongoDB running on `mongodb://127.0.0.1:27017` (or a free Atlas M0 connection string)

### 1. Backend

```bash
cd api
npm install
cp .env.example .env        # then fill in secrets (see below)
npm run dev                 # http://localhost:4000/api/health
```

### 2. Frontend

```bash
cd web
npm install
npm run dev                 # http://localhost:3000
```

### 3. Environment (`api/.env`)

| Key | Where to get it |
|---|---|
| `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` | `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `MONGO_URL` | local default works out of the box |
| `NODE_ENV` | `development` (set `production` for deploy) |

### Webhooks in local dev

N/A — mock billing simulates webhook events locally; no external service needed.

## Tests & lint

```bash
cd api && npm run lint && npm test
cd web && npm run lint
```

## Docs

- [DECISIONS.md](./DECISIONS.md) — what was built vs skipped, trade-offs, mocks
- [SECURITY.md](./SECURITY.md) — measures taken and known gaps