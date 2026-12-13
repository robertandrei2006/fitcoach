# Stage 1 - Database model

PostgreSQL on Neon. Source: [`db/schema.sql`](../db/schema.sql) (tables, constraints,
functions, triggers, views), [`db/seed.sql`](../db/seed.sql) (fixtures),
[`db/indexes.sql`](../db/indexes.sql) (performance indexes).

## ER diagram

```mermaid
erDiagram
    roles ||--o{ users : has
    users ||--o{ sessions : "logs in"
    users ||--o| trainer_profiles : "is a"
    users ||--o| client_profiles : "is a"
    cities ||--o{ trainer_profiles : "located in"
    cities ||--o{ client_profiles : "lives in"
    trainer_profiles ||--o{ trainer_specialties : has
    specialties ||--o{ trainer_specialties : "belongs to"
    trainer_profiles ||--o{ reviews : receives
    client_profiles ||--o{ reviews : writes
    trainer_profiles ||--o{ transformations : shows
    client_profiles ||--o{ subscriptions : buys
    trainer_profiles |o--o{ subscriptions : "coaches (NULL = tools only)"
    subscriptions ||--o{ payments : "paid by"
    client_profiles ||--o{ workouts : does
    trainer_profiles |o--o{ workouts : plans
    workouts ||--o{ workout_exercises : contains
    exercises ||--o{ workout_exercises : "used in"
    workout_exercises ||--o{ set_logs : "logged as"
    users |o--o{ exercises : "created by"
    users |o--o{ foods : "created by"
    foods |o--o{ food_logs : "eaten in (NULL = quick add)"
    client_profiles ||--o{ food_logs : logs
    client_profiles ||--o{ nutrition_goals : has
    client_profiles ||--o{ body_weight_logs : logs
    client_profiles ||--o| checkin_schedules : has
    trainer_profiles ||--o{ checkin_schedules : sets
    client_profiles ||--o{ checkins : sends
    checkins ||--o{ checkin_photos : contains
    client_profiles ||--o{ conversations : "talks in"
    trainer_profiles ||--o{ conversations : "talks in"
    conversations ||--o{ messages : contains
    users ||--o{ messages : sends
    checkins |o--o{ messages : "posted as"
    users ||--o{ user_reports : "reports / is reported"
    reviews |o--o{ user_reports : "reported in"
    transformations |o--o{ user_reports : "reported in"
    messages |o--o{ user_reports : "reported in"
```

`platform_settings` is a single-row table (no relations).

## Tables (27)

| # | Table | Purpose | Key constraints |
|---|---|---|---|
| 1 | `roles` | admin / trainer / client | UNIQUE name |
| 2 | `users` | accounts | UNIQUE email, CHECK email format and lowercase, FK role |
| 3 | `sessions` | login sessions (hash of the token) | UNIQUE token_hash, CHECK expiry, ON DELETE CASCADE |
| 4 | `cities` | cities with coordinates for the distance filter | UNIQUE (name, county), CHECK lat/lng range |
| 5 | `trainer_profiles` | 1:1 with users | PK = FK user_id, CHECK price > 0, CHECK online OR in person |
| 6 | `client_profiles` | 1:1 with users | CHECK goal, sex, height, birth date |
| 7 | `specialties` | e.g. Fat loss, Strength | UNIQUE name |
| 8 | `trainer_specialties` | M:N trainers - specialties | composite PK |
| 9 | `reviews` | rating 1-5 + comment | UNIQUE (client, trainer), CHECK rating, trigger |
| 10 | `transformations` | before / after photos of a trainer | CHECK duration |
| 11 | `platform_settings` | commission %, tools-only price | single row: CHECK id = 1 |
| 12 | `subscriptions` | WITH_TRAINER / TOOLS_ONLY | CHECK type <-> trainer, CHECK status, partial UNIQUE one active per client |
| 13 | `payments` | monthly payments with the commission split | CHECK fee + trainer = amount, UNIQUE (subscription, period_start), trigger |
| 14 | `exercises` | shared exercise library | UNIQUE name, CHECK muscle group |
| 15 | `workouts` | a workout of a client on a date | CHECK status, CHECK done <-> completed_at |
| 16 | `workout_exercises` | exercises of a workout with targets | UNIQUE (workout, position), CHECK sets/reps |
| 17 | `set_logs` | reps x kg of each set | UNIQUE (workout_exercise, set_number) |
| 18 | `foods` | shared food list, values per 100 g | CHECK protein + carbs + fat <= 100, UNIQUE name per author (expression index) |
| 19 | `food_logs` | calorie diary entries: a food with grams **or** a quick add (kcal + optional macros) | CHECK `food_logs_food_or_quick` (exactly one kind, `num_nonnulls`), CHECK meal type, FK food RESTRICT |
| 20 | `nutrition_goals` | kcal / macro goals with history | UNIQUE (client, valid_from), CHECK ranges |
| 21 | `body_weight_logs` | weigh-ins | UNIQUE (client, log_date), CHECK 30-300 kg |
| 22 | `checkin_schedules` | photos every N days | UNIQUE client, CHECK 1-60 days |
| 23 | `checkins` | one check-in: weight + note, groups the photos | CHECK weight, trigger posts it in the chat |
| 24 | `checkin_photos` | photo metadata (file on disk) | FK checkin CASCADE, UNIQUE (checkin, pose), CHECK pose |
| 25 | `conversations` | chat between one client and one trainer | UNIQUE (client, trainer), last-read timestamps per side |
| 26 | `messages` | chat messages (text and / or a check-in) | CHECK has content, CHECK length, trigger: sender must be a participant |
| 27 | `user_reports` | reports / moderation tickets | one FK per kind of target + CHECK `reports_exactly_one_target` (`num_nonnulls = 1`), CHECK not yourself, CHECK closed <-> handled_at, partial UNIQUE one open report per reporter and target |

`reviews`, `transformations` and `messages` have a `hidden_at` column: moderated content is hidden, not deleted.

## Referential actions (ON DELETE)

- **CASCADE** for data that belongs to its parent: deleting a client profile deletes his diary, weigh-ins, photos and workouts;
  deleting a workout deletes its exercises and sets.
- **RESTRICT** where history must be kept: subscriptions and payments (financial records),
  foods used in diaries, exercises used in workouts. The app then suggests deactivating instead.
- **SET NULL** for optional authorship: `foods.created_by`, `exercises.created_by`, `workouts.trainer_id`.

## Functions, triggers and views

| Object | Type | What it does |
|---|---|---|
| `distance_km(lat1, lng1, lat2, lng2)` | SQL function (IMMUTABLE) | Haversine distance, used by the trainer search |
| `reviews_require_subscription` | BEFORE trigger | rejects a review if the client never had a subscription with the trainer |
| `reviews_refresh_rating` | AFTER trigger | recomputes `trainer_profiles.rating_avg / rating_count` (hidden reviews excluded) |
| `payments_split` | BEFORE INSERT trigger | fills the commission % and splits the amount platform / trainer |
| `checkins_to_chat` | AFTER INSERT trigger | posts a new check-in in the chat with the client's current trainer (creates the conversation if needed) |
| `messages_sender_is_participant` | BEFORE trigger | only the client or the trainer of the conversation can send messages in it |
| `v_food_log_nutrients` | view | every diary entry with kcal / macros, for food entries and quick adds (`COALESCE`) |
| `v_daily_nutrition` | view | kcal and macros per client per day (built on `v_food_log_nutrients`) |
| `v_set_performance` | view | every logged set with its estimated 1RM (Epley: weight x (1 + reps / 30)) |
| `v_current_nutrition_goal` | view | the goal in force today for each client (`DISTINCT ON`) |
| `v_monthly_revenue` | view | gross, platform fees and trainer payouts per month |

## Normalization

The schema is in 3NF. Two deliberate exceptions, both documented in DECISIONS.md:
- `trainer_profiles.rating_avg / rating_count` are derived from `reviews` (kept by a trigger) for fast search and sorting.
- `payments.platform_fee_pct / platform_fee_amount / trainer_amount` are a snapshot at payment time
  (a historical fact, not a duplicate of `platform_settings`).

## Fixtures

`db/seed.sql` is run automatically by `web/scripts/db-setup.mjs` when the database is empty.
All dates are relative to `CURRENT_DATE`, so the data always looks recent:
41 users, 20 cities, 36 subscriptions with 114 payments, 362 workouts with ~4,700 logged sets,
98 foods and ~4,300 diary entries, ~730 weigh-ins, 124 check-ins with 248 photos, 22 conversations with
282 messages (the check-in messages are created by the trigger), 25 reviews, 20 transformations,
5 reports in every state (two open reports on the same spam review, one in review, one resolved, one dismissed).

## Reports: why one foreign key per target

A report can point to an account, a review, a transformation or a message. A single generic
`target_type + target_id` pair cannot have a FOREIGN KEY (it would point to different tables), so the
database could not stop a report to a row that does not exist. Instead there are four nullable foreign keys
and one CHECK:

```sql
CONSTRAINT reports_exactly_one_target
    CHECK (num_nonnulls(reported_user_id, review_id, transformation_id, message_id) = 1)
```
and a partial unique index stops duplicates while a ticket is open:
```sql
CREATE UNIQUE INDEX user_reports_one_open_per_target
    ON user_reports (reporter_id, COALESCE(reported_user_id, 0), COALESCE(review_id, 0),
                     COALESCE(transformation_id, 0), COALESCE(message_id, 0))
    WHERE status IN ('open', 'in_review');
```

## Personal records (window functions)

```sql
SELECT exercise_id, name, e1rm AS best_e1rm, weight_kg AS best_weight, reps AS best_reps, heaviest_kg, first_e1rm
FROM (
  SELECT p.*, e.name,
         row_number()  OVER (PARTITION BY p.exercise_id ORDER BY p.e1rm DESC, p.scheduled_date) AS rn,
         max(p.weight_kg) OVER (PARTITION BY p.exercise_id) AS heaviest_kg,
         first_value(p.e1rm) OVER (PARTITION BY p.exercise_id ORDER BY p.scheduled_date, p.set_number) AS first_e1rm
  FROM v_set_performance p JOIN exercises e ON e.id = p.exercise_id
  WHERE p.client_id = $1
) ranked
WHERE rn = 1;
```
When a set is saved, the API compares its e1RM with `max(e1rm)` of all the other sets of the same exercise
and answers `record` if it is higher (the "🏆 New personal record" banner).
