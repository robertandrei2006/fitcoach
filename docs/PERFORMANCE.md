# Stage 4 - Performance: indexes and load test

## Method

1. **Bulk data** - `npm run perf:bulk` runs [`db/perf/bulk_data.sql`](../db/perf/bulk_data.sql):
   2,000 extra trainers and 2,000 extra clients, ~20,000 foods, **~900,000 diary entries**,
   50,000 subscriptions / payments / reviews / conversations and **~300,000 chat messages**. With only the fixtures (a few thousand rows)
   every query is fast and the indexes would not show any difference.
2. **Measurement** - `npm run perf:explain` ([`web/scripts/perf.mjs`](../web/scripts/perf.mjs)) runs each query
   with `EXPLAIN (ANALYZE, BUFFERS)` 5 times and keeps the median:
   - *without the index*: `BEGIN; DROP INDEX ...; EXPLAIN ANALYZE ...; ROLLBACK;` (the rollback brings the index back)
   - *with the index*: the same query normally.
   The full plans are written to [`PERFORMANCE_RESULTS.md`](PERFORMANCE_RESULTS.md).
3. **Cleanup** - `npm run perf:cleanup` deletes the bulk data.

The numbers below were measured on a local PostgreSQL 16; on Neon the absolute times
are higher (network + shared machine) but the plans and the ratios are the same.
Re-run `npm run perf:explain` on Neon to get your own numbers for the presentation.

## Indexes and results

All indexes are in [`db/indexes.sql`](../db/indexes.sql).

| Query (where it is used) | Index | Without | With | Plan change |
|---|---|---:|---:|---|
| Q1 Food diary of a client for a day (diary page, Today, every load test user) | `food_logs (client_id, log_date)` | 41.0 ms | 0.03 ms | Parallel Seq Scan over 900k rows -> Index Scan |
| Q2 Food search "name contains ..." (Add food) | GIN `lower(name) gin_trgm_ops` | 7.0 ms | 0.75 ms | Seq Scan -> Bitmap Index Scan on trigrams |
| Q3 Is a food used in any diary? (FK check when the admin deletes a food, food usage report) | `food_logs (food_id)` | 37.2 ms | 0.01 ms | Parallel Seq Scan -> Index Only Scan |
| Q4 Reviews of a trainer, newest first (trainer profile) | `reviews (trainer_id, created_at DESC)` | 2.3 ms | 0.03 ms | Seq Scan + Sort -> Bitmap Index Scan |
| Q5 Revenue of the last 30 days (admin dashboard, reports) | `payments (paid_at)` | 4.8 ms | 0.02 ms | Seq Scan -> Index Scan (range) |
| Q6 Best rated trainers accepting clients (search sorted by rating) | partial `trainer_profiles (rating_avg DESC, rating_count DESC) WHERE accepting_clients` | 0.51 ms | 0.02 ms | Seq Scan + top-N Sort -> Index Scan, stops after 20 rows |
| Q7 New chat messages since the last one (the chat polls every 4 s) | `messages (conversation_id, id)` | 11.4 ms | 0.01 ms | Parallel Seq Scan over 300k messages -> Index Scan |

### Why each index

- **Q1 - composite index (client_id, log_date)**. The diary filters on both columns with `=`. The client
  column goes first, so the same index also serves "all entries of a client between two dates"
  (charts, weekly report). Without it PostgreSQL reads all 900k rows to return 3.
- **Q2 - trigram GIN index**. `LIKE '%chick%'` has a wildcard at the start, so a normal B-tree cannot be used.
  `pg_trgm` splits the names in 3-letter pieces (`chi`, `hic`, `ick`...) and the GIN index finds the rows
  that contain all the pieces. It is built on `lower(name)` because the query compares in lower case:
  an expression index is used only when the query contains the same expression.
- **Q3 - index on the foreign key food_id**. PostgreSQL does not index foreign keys automatically.
  When a row of `foods` is deleted, PostgreSQL must check `food_logs` for references (`ON DELETE RESTRICT`);
  without this index every delete of a food would read the whole diary table.
- **Q4 - (trainer_id, created_at DESC)**. Filters by trainer and returns the rows already in the order of the
  `ORDER BY`, so no sort step is needed. The existing `UNIQUE (client_id, trainer_id)` index cannot be used
  because `trainer_id` is its second column.
- **Q5 - paid_at**. Range condition (`>=`) on a date: the B-tree jumps to the first date and reads forward.
- **Q7 - (conversation_id, id)**. Every open chat asks `WHERE conversation_id = $1 AND id > $2 ORDER BY id`
  every 4 seconds. Both conditions and the order match the index, so a poll with no new messages reads
  one index page. Without it, every poll of every user would scan all the messages. Index on the
  pair, not only on the foreign key, because of the `id >` range and the `ORDER BY`.
- **Q6 - partial index**. Only the rows with `accepting_clients = true` are in the index (smaller), and its
  order matches the `ORDER BY`, so `LIMIT 20` reads just 20 index entries.

### Indexes that already existed (from Stage 1)

`PRIMARY KEY` and `UNIQUE` constraints create indexes automatically, so these queries were already fast:
one weigh-in per day `body_weight_logs (client_id, log_date)`, sets of an exercise `set_logs (workout_exercise_id, set_number)`,
session lookup `sessions (token_hash)`, one active subscription `subscriptions (client_id) WHERE status = 'active'`.
`schema.sql` also has basic indexes for the workout list `workouts (client_id, scheduled_date)`
and for the trainer's clients `subscriptions (trainer_id)`.

### Cost of the indexes

Every index makes INSERT / UPDATE slower and takes disk space. For this reason only queries that run
often or on big tables got an index. The tables with many writes (`food_logs`, `set_logs`) have
at most two extra indexes.

## Load test (Locust)

File: [`loadtest/locustfile.py`](../loadtest/locustfile.py). Three kinds of simulated users:

| User | Share | Behaviour |
|---|---|---|
| ClientUser | 8/11 | logs in as a test client; reads the diary, searches foods, adds and deletes a diary entry, reads workouts, logs weight, opens the Today page, **polls the chat and sends messages** |
| TrainerUser | 1/11 | logs in as a trainer; opens the dashboard, downloads the earnings report |
| VisitorUser | 2/11 | not logged in; searches trainers with different filters |

### How to run it

```
cd web
npm run build
npm start                       # production server
# in a second terminal, in the project folder:
pip install locust
locust -f loadtest/locustfile.py --host http://localhost:3000 --headless -u 50 -r 10 -t 60s --csv loadtest/results/50-users
```
Or without `--headless` and open http://localhost:8089 for the live charts.

### Results

Measured with the production build and local PostgreSQL, **with the bulk data loaded** (900k diary rows).
CSV files in [`loadtest/results/`](../loadtest/results).

**50 users, 60 s** - 1,560 requests, **0 failures**, 26 req/s

| Request | Median | 95% | 99% |
|---|---:|---:|---:|
| GET diary of a day | 6 ms | 14 ms | 39 ms |
| GET food search | 7 ms | 18 ms | 480 ms |
| POST diary entry | 7 ms | 11 ms | 24 ms |
| GET new chat messages (poll) | 7 ms | 18 ms | 220 ms |
| POST chat message | 8 ms | 12 ms | 13 ms |
| GET trainer search | 7 ms | 360 ms | 770 ms |
| GET workout detail | 8 ms | 17 ms | 50 ms |
| Today page (server rendered) | 15 ms | 44 ms | 80 ms |
| Trainer dashboard page | 15 ms | 32 ms | 73 ms |
| POST login (bcrypt) | 780 ms | 860 ms | 870 ms |
| **All** | **7 ms** | **51 ms** | **790 ms** |

**200 users, 60 s** - 4,921 requests, **0 failures**, 83 req/s. The median stays under 10 ms,
but the 95th percentile grows to about 3 s. The cause is the login: 200 bcrypt hashes in the first
seconds (ramp-up of 20 users/s) keep the CPU busy (login median 6.3 s), and the other requests wait
behind them. After the ramp-up the response times return to normal.

### Conclusions

- With the indexes, the most frequent requests answer in under 10 ms (median) even with ~900k diary rows.
- No request failed at 50 or 200 concurrent users.
- The bottleneck is the CPU cost of bcrypt at login (on purpose, for security), not the database.
  Possible improvements: a login rate limit, more Node.js processes, or a lower bcrypt cost.
- The chat polling (the most frequent request with many users online) stays at ~7 ms thanks to the
  `messages (conversation_id, id)` index.
- The trainer search is the heaviest query (Haversine distance + subqueries for every trainer);
  with 2,000 trainers its 95th percentile is about 130 ms. A next step would be a bounding-box filter
  on the coordinates before computing the exact distance.
