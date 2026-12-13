# FitCoach

**A fitness coaching platform where personal trainers and their clients work in one place: workout plans with per-set logging, a calorie and macro diary, weekly check-ins with photos, and a built-in chat, backed by a PostgreSQL schema of 27 tables where the business rules (commission split, rating aggregation, one active subscription per client) are enforced by the database itself.**

> **3rd place at Pitch Day, Databases II.**

<p>
  <img src="docs/design/screens/client-01-today.png" alt="Client: Today" width="24%">
  <img src="docs/design/screens/client-02-diary.png" alt="Client: food diary" width="24%">
  <img src="docs/design/screens/client-04-workout-in-progress.png" alt="Client: workout in progress" width="24%">
  <img src="docs/design/screens/client-05-progress.png" alt="Client: progress" width="24%">
</p>

<img src="docs/design/screens/trainer-laptop-01-dashboard.png" alt="Trainer dashboard" width="49%"> <img src="docs/design/screens/trainer-laptop-05-messages.png" alt="Trainer messages" width="49%">

*Screens from the design system in [`docs/design/`](docs/design/DESIGN.md) (warm "wellness" identity, light theme shown). The app also ships a dark theme with an Auto / Light / Dark switch.*

## Features

**Client**
- Daily dashboard: calorie ring, macros, today's workout, weight trend
- Food diary with search, quick-add calories and "copy meal from yesterday"
- Workouts with per-set logging, a rest timer and personal records (estimated 1RM)
- Body-weight tracking, weekly check-in photos, charts of progress
- Chat with the trainer (check-ins are posted into the conversation automatically)
- Find a coach: search and filter trainers, read reviews, subscribe

**Trainer**
- Dashboard of clients with last check-in, weekly adherence and "needs attention" flags
- Workout builder and duplication, exercise library, nutrition targets
- Review check-in photos, reply in chat
- Earnings: gross, platform fee and net per month
- Public profile with rating, price and transformations

**Admin**
- Platform dashboard and revenue
- Moderation queue: users report accounts, reviews, transformations and chat messages; the admin hides content or deactivates accounts (nothing is hard-deleted)
- Generic CRUD over every table, platform settings and billing
- Reports as PDF, Excel and CSV

## Tech stack

| Layer | Choice |
|---|---|
| App | Next.js 16 (App Router), JavaScript, React 19 |
| Styling | Tailwind CSS 4, design tokens, light and dark themes |
| Database | PostgreSQL on Neon, **hand-written SQL** through `pg` (no ORM) |
| DB logic | CHECK constraints, triggers (commission split, rating denormalization, check-in to chat), views, partial unique indexes, trigram GIN index |
| Auth | bcrypt passwords, server-side sessions (SHA-256 of a random token in an HttpOnly cookie), role-based and row-level access rules |
| Reports | `exceljs`, `pdf-lib`, hand-written CSV |
| Testing | Locust (load), Playwright (screenshots, modal, motion and rest-timer checks), `EXPLAIN ANALYZE` benchmarks |

## Database and performance

The schema ([`db/schema.sql`](db/schema.sql)) has 27 tables. Rules live in the database: a trigger splits every payment between trainer and platform, another keeps each trainer's average rating in sync, and a partial unique index guarantees one active subscription per client. Design rationale is in [`DECISIONS.md`](DECISIONS.md) and [`docs/DATABASE.md`](docs/DATABASE.md).

Each index was added only after `EXPLAIN (ANALYZE, BUFFERS)` showed a benefit on **~900,000 diary rows and ~300,000 chat messages** ([full plans](docs/PERFORMANCE_RESULTS.md), [method](docs/PERFORMANCE.md)):

| Query | Without index | With index | Speed-up |
|---|---:|---:|---:|
| Food diary of one client for one day | 41.0 ms | 0.027 ms | 1518x |
| Is a food used in any diary? | 37.2 ms | 0.013 ms | 2864x |
| New chat messages (polled every 4 s) | 11.4 ms | 0.008 ms | 1426x |
| Platform revenue, last 30 days | 4.8 ms | 0.020 ms | 238x |
| Reviews on a trainer profile | 2.3 ms | 0.031 ms | 75x |
| Best-rated trainers (top 20) | 0.51 ms | 0.018 ms | 28x |
| Food search, "name contains" | 7.0 ms | 0.75 ms | 9x |

**Load test (Locust, 60 s, with the data above):** 50 users gave 1,560 requests with **0 failures**, median **7 ms**. 200 users gave 4,921 requests with **0 failures**, 83 req/s, median under 10 ms. The only slow request is login, which is bcrypt on purpose. Raw CSVs are in [`loadtest/results/`](loadtest/results).

## Run it locally

Requirements: Node.js 20+ and a free [Neon](https://neon.tech) project (or any PostgreSQL with the `pg_trgm` extension).

```bash
cd web
cp .env.example .env.local      # then paste your connection string into DATABASE_URL
npm install
npm run dev                     # first start creates the schema and loads the demo data
```

Open http://localhost:3000. Use the direct connection string (host without `-pooler`).

**Demo logins** (all fictional data, password `Password123!`):

| Role | Email |
|---|---|
| Client (with a trainer) | `client01@example.com` |
| Trainer | `trainer01@example.com` |
| Admin | `admin@example.com` |

Other commands (in `web/`): `npm run build && npm start`, `npm run db:reset`, `npm run lint`, `npm run perf:bulk` / `perf:explain` / `perf:cleanup`.

## Project layout

```
db/        schema.sql, seed.sql (fake demo data), indexes.sql, perf/ bulk-data scripts
web/       Next.js app: app/ (pages + API routes), components/, lib/ (db, auth, access, reports)
loadtest/  Locust file and results
docs/      topic, database, pages, auth, performance, reports, design system and mockups
```

## License

**All rights reserved.** The source is public so it can be viewed as part of my portfolio, but it is **not licensed for reuse**: no permission is granted to copy, modify, distribute or use it, in whole or in part, without my written consent.
