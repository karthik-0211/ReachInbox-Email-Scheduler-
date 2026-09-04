# ReachInbox / Outbox Distributed Email Job Scheduler

A production-grade, distributed Email Scheduling and Lead Campaign Platform built with **React, Vite, Tailwind CSS, Node.js, Express, TypeScript, Prisma, PostgreSQL, BullMQ, Redis (AOF + TLS), Nodemailer (Ethereal SMTP), Elasticsearch, Google OAuth 2.0, and Slack OAuth 2.0**.

---

## 🌐 Live Cloud Deployment

| Service | Live URL | Description |
| :--- | :--- | :--- |
| **Frontend Web App** | [https://reachinbox-frontend-cuye.onrender.com](https://reachinbox-frontend-cuye.onrender.com) | React 18 + Vite SPA on Render Global CDN |
| **Backend REST API** | [https://reachinbox-backend-9lfl.onrender.com](https://reachinbox-backend-9lfl.onrender.com) | Express + Node.js API with embedded BullMQ worker |
| **BullMQ Admin Queue** | [https://reachinbox-backend-9lfl.onrender.com/admin/queues](https://reachinbox-backend-9lfl.onrender.com/admin/queues) | Live Bull-Board UI (`admin` / `adminpassword`) |
| **Backend Health Check** | [https://reachinbox-backend-9lfl.onrender.com/health](https://reachinbox-backend-9lfl.onrender.com/health) | Real-time DB & Redis health check |

---

## Architecture Diagram

```
                    ┌────────────────────────────────────────┐
                    │        React Frontend (Vite)           │
                    │   Figma UI Fidelity + Tailwind CSS     │
                    └───────────────────┬────────────────────┘
                                        │ REST / JWT Auth
                                        ▼
                    ┌────────────────────────────────────────┐
                    │         Express API (TypeScript)       │
                    │    Validation (Zod), OAuth, Routes     │
                    └───────────────┬─┬─┬────────────────────┘
                                    │ │ │
             ┌──────────────────────┘ │ └────────────────────┐
             ▼                        │                      ▼
     ┌──────────────┐                 │               ┌──────────────┐
     │  PostgreSQL  │                 │               │    Redis     │
     │ Source Truth │                 │               │ BullMQ Queue │
     │ (via Prisma) │                 │               │ Atomic Limits│
     └──────────────┘                 │               └──────┬───────┘
                                      │                      │
                                      ▼                      ▼
                           ┌──────────────────┐    ┌─────────────────┐
                           │  BullMQ Board    │    │ BullMQ Worker(s)│
                           │  /admin/queues   │    │ Concurrency: N  │
                           └──────────────────┘    └────────┬────────┘
                                                            │
                            ┌───────────────────────────────┼───────────────────────────────┐
                            ▼                               ▼                               ▼
                     ┌────────────┐                  ┌──────────────┐                ┌─────────────┐
                     │  Ethereal  │                  │Elasticsearch │                │    Slack    │
                     │  SMTP Send │                  │ Full-Text ES │                │ Rate Alerts │
                     └────────────┘                  └──────────────┘                └─────────────┘
```

---

## Key Architectural Principles & Highlights

1. **NO Periodic Crons**: Absolutely **no `node-cron`, `setInterval` pollers, or OS crons**. All timing is governed natively by BullMQ delayed jobs backed by persistent Redis.
2. **Persistence & Restart Resilience**:
   - Docker Redis runs with `--appendonly yes` (AOF sync every second).
   - PostgreSQL uses durable storage volumes.
   - **Startup Reconciliation**: On startup, the backend/worker queries PostgreSQL for unfulfilled scheduled jobs (`status = 'scheduled'`) and idempotently recreates missing BullMQ jobs using deterministic IDs (`email-job-${id}`).
3. **Exact-Once & Concurrency Safety**:
   - Atomic database state transition prevents duplicate worker processing:
     ```sql
     UPDATE email_jobs
     SET status = 'processing', attempts = attempts + 1
     WHERE id = :id AND status = 'scheduled'
     ```
   - Only the single worker process that transitions the row to `processing` owns the SMTP send. Other concurrent workers immediately exit.
4. **Distributed Atomic Hourly Rate Limiting**:
   - Redis atomic Lua script (`RATE_LIMIT_LUA`) inspects `rate-limit:${senderId}:${hourWindow}` before incrementing.
   - If the sender limit is reached, the job is **never dropped or marked failed**; it is automatically rescheduled to the start of the next hour window (`getNextHourStartDate()`).
5. **Atomic Inter-Email Send Delay**:
   - Per-sender minimum delay (default: 2s) enforced across distributed workers using atomic Redis state (`email:last-send:${senderId}`). If claimed too early, the worker reschedules the job for the remaining delay.
6. **Real Slack OAuth & Deduplicated Alerts**:
   - Connect real Slack workspaces via OAuth 2.0.
   - Triggers rate limit notifications formatted cleanly into Slack, deduplicated per sender and hour window via key `slack-alert:${senderId}:${hourWindow}`.
7. **Elasticsearch Full-Text Search**:
   - Indexes `recipient`, `subject`, `body`, and `status`.
   - Multi-match full text search with graceful fallback to PostgreSQL if Elasticsearch is temporarily offline.
8. **Figma Visual Fidelity**:
   - Matches the Outbox/ReachInbox design system with left sidebar navigation, green Compose button, lead parser statistics pills, schedule popover picker, and rich email detail modal.

---

## Monorepo Structure

```
ReachInbox-Email-Scheduler/
├── apps/
│   ├── backend/
│   │   ├── prisma/
│   │   │   ├── schema.prisma          # PostgreSQL relational schema
│   │   │   └── seed.ts                # Development seed script
│   │   ├── src/
│   │   │   ├── config/                # Env (Zod), Logger (Pino), Redis, Prisma, ES, Nodemailer
│   │   │   ├── controllers/           # Auth, Campaign, Email, Sender, Slack, Health
│   │   │   ├── middleware/            # Auth JWT, Zod Validation, ErrorHandler, BullBoardAuth
│   │   │   ├── queues/                # BullMQ queue definition & Startup Reconciliation
│   │   │   ├── workers/               # Email worker processor & Standalone runner
│   │   │   ├── services/              # Campaign, Email, Slack, Elasticsearch services
│   │   │   ├── routes/                # Express REST routes & Bull-Board adapter
│   │   │   ├── utils/                 # Redis Lua scripts, CSV parser, UTC time helpers
│   │   │   ├── types/                 # Shared TypeScript interfaces
│   │   │   ├── app.ts                 # Express application setup
│   │   │   └── server.ts              # HTTP server bootstrap & graceful shutdown
│   │   ├── tests/                     # Concurrency, Rate Limiter, Send Delay, CSV parser tests
│   │   ├── package.json
│   │   └── tsconfig.json
│   │
│   └── frontend/
│       ├── src/
│       │   ├── api/                   # Axios API client, Auth, Campaign, Email, Slack API
│       │   ├── components/            # Common UI (Button, Input, Modal, Badge, Table, Pagination)
│       │   ├── components/compose/    # ComposeModal with CSV drag-and-drop & preset scheduler
│       │   ├── components/email/      # EmailDetailModal with live Ethereal link preview
│       │   ├── components/layout/     # AppLayout, Sidebar, Header with search bar
│       │   ├── context/               # AuthContext & ToastContext
│       │   ├── pages/                 # LoginPage, ScheduledPage, SentPage, SlackPage, SendersPage
│       │   ├── router/                # React Router with ProtectedRoute guards
│       │   ├── types/                 # Frontend interfaces
│       │   ├── App.tsx
│       │   └── main.tsx
│       ├── package.json
│       ├── tailwind.config.js
│       └── vite.config.ts
│
├── docker/                            # Dockerfiles & Nginx config
├── docker-compose.yml                 # Postgres, Redis (AOF), Elasticsearch, Backend, Worker, Frontend
├── .env.example                       # Documented environment variables
├── .gitignore
├── package.json                       # Root workspaces configuration
└── README.md
```

---

## Prerequisites

- **Node.js**: v18+ (tested on Node v20/v24)
- **npm**: v9+
- **Docker & Docker Compose** (for running PostgreSQL, Redis, and Elasticsearch containers)

---

## Quick Start & Setup Guide

### 1. Clone & Install Dependencies

```bash
git clone <repo-url>
cd ReachInbox-Email-Scheduler
npm install
```

### 2. Configure Environment Variables

Copy the environment template:
```bash
cp .env.example .env
```

Review `.env`:
```env
PORT=5000
FRONTEND_URL=http://localhost:5173
BACKEND_URL=http://localhost:5000

DATABASE_URL=postgresql://postgres:postgres@localhost:5432/email_scheduler?schema=public

REDIS_HOST=localhost
REDIS_PORT=6379

ELASTICSEARCH_URL=http://localhost:9200

JWT_SECRET=super-secure-jwt-secret-key-at-least-32-chars-long-here-2026
SESSION_SECRET=super-secure-session-secret-key-at-least-32-chars-here-2026

WORKER_CONCURRENCY=5
MIN_EMAIL_DELAY_SECONDS=2
MAX_EMAILS_PER_HOUR_PER_SENDER=200
```

### 3. Launch Infrastructure via Docker Compose

```bash
docker compose up -d postgres redis elasticsearch
```

### 4. Run Database Migrations & Seed Sample Data

```bash
npx prisma db push --schema=apps/backend/prisma/schema.prisma
npm run db:seed --workspace=apps/backend
```

### 5. Start the Development Services

Run in separate terminal tabs:

**Tab 1: Backend API**
```bash
npm run dev --workspace=apps/backend
```

**Tab 2: BullMQ Worker Process**
```bash
npm run dev:worker --workspace=apps/backend
```

**Tab 3: React Frontend**
```bash
npm run dev --workspace=apps/frontend
```

Open **http://localhost:5173** in your browser!

---

## Live Monitoring & Dashboards

- **Frontend App**: [http://localhost:5173](http://localhost:5173)
- **BullMQ Queue Monitoring**: [http://localhost:5000/admin/queues](http://localhost:5000/admin/queues)
  - Default User: `admin`
  - Default Password: `adminpassword`
- **Backend Health Check**: [http://localhost:5000/health](http://localhost:5000/health)

---

## Running Automated Tests

Run the automated Vitest test suite covering concurrency claims, Redis Lua rate limiting, minimum inter-email delay, and CSV lead parsing:

```bash
npm run test --workspace=apps/backend
```

**Test Results:**
- `tests/concurrency.test.ts` (Atomic claim race condition prevention)
- `tests/rateLimiter.test.ts` (Atomic Redis Lua rate limit script)
- `tests/sendDelay.test.ts` (Atomic minimum inter-email send delay)
- `tests/csvParser.test.ts` (Lead deduplication, validation, formatting)

---

## 5-Minute Interviewer Demo Guide

### Demo 1: Authentication
1. Open `http://localhost:5173/login`.
2. Click **"Quick Demo Login"** (or **"Sign in with Google"** if GCP OAuth is configured).
3. The dashboard loads showing the Outbox sidebar and top user profile.

### Demo 2: Composing & Scheduling Leads
1. Click the green **"Compose"** button.
2. Choose sender `oliver.brown@reachinbox.ai`.
3. Upload a CSV or sample text with recipient leads:
   ```csv
   email,name
   alex@company.com,Alex
   sarah@cyberdyne.io,Sarah
   john@example.com,John
   ```
4. Observe the stats pill: `3 leads found • 3 valid • 0 invalid • 0 duplicates`.
5. Set start time to **"In 1 Minute"**, delay to `2s`.
6. Click **"Schedule Campaign"**.
7. Navigate to **"Scheduled Emails"** tab to see pending BullMQ delayed jobs.

### Demo 3: Live Queue Inspection
1. Open `http://localhost:5000/admin/queues` (Login: `admin` / `adminpassword`).
2. Observe delayed BullMQ jobs under `email-scheduler`.

### Demo 4: Ethereal SMTP Delivery & Preview
1. Once the scheduled time elapses, the BullMQ worker claims and dispatches the email via Ethereal SMTP.
2. Navigate to **"Sent Emails"** tab.
3. Click on the sent email row or the **"View Email"** link.
4. The live Ethereal Mail preview opens in a new tab showing the delivered HTML email.

### Demo 5: Elasticsearch Full-Text Search
1. Type a recipient name, domain (e.g. `cyberdyne`), or subject keyword into the top search bar.
2. Results are instantly queried and filtered via Elasticsearch with debounced requests.

### Demo 6: Rate Limiting & Slack Alert
1. In `apps/backend/src/config/env.ts` or `.env`, set `MAX_EMAILS_PER_HOUR_PER_SENDER=3`.
2. Schedule a campaign with 5 recipients.
3. First 3 emails send immediately in current hour window.
4. Emails 4 & 5 are automatically rescheduled to the next UTC hour window.
5. If Slack is connected, a rate limit notification block is delivered to your Slack channel.

### Demo 7: Restart Resilience
1. Schedule a campaign for 2 minutes into the future.
2. Stop the API and worker process (`Ctrl + C`).
3. Start the worker again (`npm run dev:worker`).
4. Startup reconciliation verifies pending database jobs and ensures BullMQ delayed queue state remains intact.
5. At the scheduled time, the email is dispatched without losing jobs.

---

## Architectural Trade-Offs

| Component | Design Choice | Rationale & Trade-off |
| :--- | :--- | :--- |
| **Source of Truth** | PostgreSQL via Prisma | Guarantees durable relational consistency and foreign key integrity across campaigns, senders, and email jobs. |
| **Queue & Rate Limits** | BullMQ + Redis (AOF) | In-memory latency with AOF persistence. Avoids database lock contention for high-throughput delayed job scheduling. |
| **Search Engine** | Elasticsearch | Provides fuzzy matching and email tokenization; designed with automatic fallback to PostgreSQL if ES is temporarily offline. |
| **Delivery Guarantee** | At-Least-Once + Atomic State Transition | External SMTP cannot guarantee mathematical exactly-once delivery; row-level atomic transition (`scheduled` -> `processing`) prevents concurrent worker duplicates. |
| **Rate Limit Rescheduling** | Delay to Next Window | Prevents dropping emails when limits are reached; jobs wait in Redis until the next hour slot. |
