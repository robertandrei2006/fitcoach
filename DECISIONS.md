# Design decisions

## Database

1. **PostgreSQL on Neon.** A relational DBMS with CHECK constraints, partial and expression indexes,
   triggers, `pg_trgm` and window functions. Neon needs no local installation.
2. **Hand-written SQL with `pg`, no ORM.** Every query is visible in the code and can be explained and
   measured with EXPLAIN. All values are parameters (`$1`), so there is no SQL injection.
3. **Profiles 1:1 with `users`** (`trainer_profiles`, `client_profiles`, PK = FK `user_id`). Login data
   is the same for everybody; profile data depends on the role. No NULL columns that only make sense for one role.
4. **`subscriptions.trainer_id` can be NULL** for the `TOOLS_ONLY` plan. A CHECK constraint enforces
   "WITH_TRAINER <=> trainer_id NOT NULL".
5. **One active subscription per client** with a partial unique index
   (`UNIQUE (client_id) WHERE status = 'active'`): old cancelled subscriptions are kept as history.
6. **The commission is stored on every payment** (`platform_fee_pct`, `platform_fee_amount`, `trainer_amount`)
   and filled by the `payments_split` trigger from `platform_settings`. Changing the commission never changes
   past payments (the fixtures contain old payments at 15% and new ones at 20%). A CHECK guarantees
   `platform_fee_amount + trainer_amount = amount`.
7. **`platform_settings` has exactly one row** (`id = 1` with `CHECK (id = 1)`), so the commission and
   the tools-only price are data, editable by the admin, not constants in the code.
8. **`rating_avg` / `rating_count` are denormalized** in `trainer_profiles` and kept up to date by a trigger
   on `reviews`. Search and sorting by rating need no aggregation over all reviews.
9. **A review requires a past subscription**: checked by a BEFORE trigger, because a CHECK constraint
   cannot look at another table.
10. **Shared food list** (`foods`): any user can add foods; `created_by` keeps the author, `is_verified`
    marks fixtures / foods approved by the admin, `is_active` hides a food without breaking existing diaries.
    `food_logs.food_id` is `ON DELETE RESTRICT`. Uniqueness of the name per author is an expression index on
    `lower(name)`.
11. **Values per 100 g in `foods`, grams in `food_logs`.** Calories are computed when reading
    (`kcal_100g * grams / 100`, view `v_daily_nutrition`), so correcting a food fixes every diary.
12. **Nutrition goals with `valid_from`** instead of one editable row: the history is kept and reports compare
    each week with the goal in force at that time.
13. **Workouts are concrete sessions** (a client + a date) with `workout_exercises` (targets) and `set_logs`
    (what was done). Templates are not a separate table: the trainer duplicates a workout to another date
    (`INSERT ... SELECT`).
14. **Upserts** (`INSERT ... ON CONFLICT ... DO UPDATE`) for data that must be unique: one set log per set,
    one weigh-in per day, one review per trainer, one goal per start date.
15. **Photos on disk, paths in the database.** Images in a database make backups and queries heavy.
    Uploaded files get random names; check-in photos are served by an API route that checks access.
16. **Cities with coordinates** + the `distance_km` SQL function (Haversine) for the distance filter, instead of
    an external maps service or PostGIS (not needed for city-level precision).
17. **Fixture dates relative to `CURRENT_DATE`** and deterministic pseudo-random values (`hashtext`),
    so the demo data always looks current and is identical on every reset.
18. **Performance indexes only after measuring** (Stage 4): six indexes, each justified by EXPLAIN ANALYZE
    before / after on ~900k rows.

## Application

19. **Next.js App Router**: pages are server components that query the database directly; changes go
    through JSON API routes (easy to test with Locust and to reuse from the phone).
20. **Own authentication** (bcrypt + sessions table + HttpOnly cookie) instead of a library, so every step
    can be explained (see docs/AUTH.md).
21. **Authorization on the server, at data level**: a trainer reaches a client only through an *active*
    subscription; other users' rows answer 404.
22. **Generic admin CRUD driven by a configuration file** (`lib/admin-tables.js`): CRUD for all 26 tables
    with one engine; database constraint errors are turned into readable messages.
23. **Mobile-first client UI** (bottom tab bar, large inputs, camera upload, web manifest), desktop-oriented
    trainer and admin UIs.
24. **Simulated payments**: the checkout creates the subscription and the first payment in one transaction;
    no card data is collected. The admin can run the monthly billing cycle.
25. **Reports generated on the server** (CSV by hand, Excel with `exceljs`, PDF with `pdf-lib`).

## Version 2

26. **Quick add in the same table as food entries** (`food_logs` with a nullable `food_id` and `quick_*` columns)
    instead of a separate table: the diary, the daily totals and the reports keep working on one table. A CHECK
    constraint (`food_logs_food_or_quick`, using `num_nonnulls`) guarantees each row is exactly one of the two kinds.
27. **One view for the nutrition formula** (`v_food_log_nutrients`): every query (diary, charts, trainer dashboard,
    reports) reads calories from it, so "food x grams / 100" and "quick values" are combined in one place.
28. **Copy a meal with `INSERT ... SELECT`**: one statement copies all the entries of a meal from yesterday; the
    button is shown only when today's meal is empty, so a double click cannot duplicate the meal.
29. **Personal records are computed, not stored**: the view `v_set_performance` adds the estimated 1RM (Epley
    formula) to every set and window functions (`ROW_NUMBER`, `MAX OVER`, `FIRST_VALUE`) pick the best set per
    exercise. Nothing to keep in sync when a set is corrected or deleted.
30. **Check-in as an entity** (`checkins` 1:N `checkin_photos`) instead of independent photos: one submission
    groups the photos, the weight and the note, and can be referenced by a chat message.
31. **Check-ins are posted in the chat by a trigger** (`checkins_to_chat`): whatever inserts a check-in (the app,
    the admin, the fixtures), the trainer always gets the message, in the same transaction.
32. **One conversation per (client, trainer) pair** (UNIQUE), with a "last read" timestamp per side for the unread
    badges, instead of a read flag on every message (one UPDATE instead of many).
33. **A trigger checks that the sender takes part in the conversation**: a CHECK cannot read another table.
34. **Polling every 4 seconds instead of websockets**: simple, works with the normal Next.js server and on a phone;
    the index `messages (conversation_id, id)` makes each poll an index range scan.
35. **Chat only while the subscription is active**: after it ends the history stays readable but read-only.
36. **Reports: one foreign key per kind of target + `CHECK (num_nonnulls(...) = 1)`** instead of a generic
    `target_type / target_id` pair, so every report points to a row that really exists (referential integrity).
37. **Moderated content is hidden (`hidden_at`), not deleted**: the decision can be undone, the report keeps
    its evidence, and the rating trigger simply ignores hidden reviews.
38. **Reports as tickets** (`open -> in_review -> resolved / dismissed`) with CHECKs that keep the state
    consistent (a closed ticket has `handled_at`, only a resolved one has a resolution). Hiding content or
    deactivating an account closes all the open duplicates about the same thing in the same transaction.
39. **Deactivating an account also deletes its sessions**: the user is logged out immediately everywhere.
40. **Dark theme by redefining the color tokens** (`:root.dark` in `globals.css`) instead of adding `dark:`
    classes to every element: the gray scale is inverted and the light tints become dark tints, keeping a
    contrast of at least 4.5:1. Three choices (Auto = follow the phone / computer, Light, Dark), saved in the
    browser; a tiny script in `<head>` applies it before the first paint, so there is no white flash.
41. **The rest timer stores the end time, not a counter** (in `localStorage`, only on the phone): when the screen
    locks or the page is reloaded, the remaining time is still correct (end time - now). It is device-only state,
    so nothing is written to the database.
42. **"Warm wellness" visual identity**: cream, mauve, peach, sage and cocoa, extended with honey (warnings),
    terracotta (errors), dusty blue (information) and plum. The Tailwind color names used in the code
    (`slate`, `brand`, `amber` ...) are redefined in `globals.css`, so the whole app changed palette from one
    file; every text / background pair was checked for a contrast of at least 4.5:1, in light and dark mode.
    Titles use the serif *Fraunces*, text uses *Manrope*; both fonts are installed with npm (self-hosted), so
    they also work offline during a demo.
43. **One time zone, Europe/Bucharest, for the database sessions and the UI.** Timestamps are stored as
    `TIMESTAMPTZ` (absolute instants), but turning them into a day or a month depends on the session time zone,
    which is UTC on Neon. Every app connection runs `SET TIME ZONE 'Europe/Bucharest'` (`lib/db.js`, also
    `db-setup.mjs` for the fixtures), and the UI formats dates and times with the same zone (`TIME_ZONE` in
    `lib/format.js`, also used by `today()`). So `CURRENT_DATE`, `created_at::date` and
    `date_trunc('month', paid_at)` give the same day and month the user sees, also just after midnight.
