# Stage 2 - Pages and CRUD operations

Pages are React Server Components that read the database directly through `web/lib/*.js`.
Changes go through JSON API routes in `web/app/api/**/route.js` (called by client components),
which also makes them easy to load test.

All pages have a theme button (🖥️ Auto / ☀️ Light / 🌙 Dark) for accessibility: *Auto* follows the
dark-mode setting of the phone or computer.

## Public pages

| Page | URL | Description |
|---|---|---|
| Landing | `/` | Presentation, links to register / log in / browse trainers. Logged-in users are redirected to their area. |
| Log in | `/login` | Email + password. Shows the test accounts. |
| Register | `/register` | Choose *I want to train* (client: goal, sex, height, birth date) or *I am a trainer* (headline, price, city, online / in person). Creates the user and the profile in one transaction. |
| Trainers | `/trainers` | Search with filters (keyword, specialty, distance from a city, max km, min rating, max price, online / in person) and sorting (recommended, rating, price, distance, experience). |
| Trainer profile | `/trainers/[id]` | Rating, specialties, price, bio, transformations (before / after), reviews. A client can subscribe here and, if he had a subscription with the trainer, write / edit / delete his review. |

## Client area (mobile-first, bottom tab bar)

| Page | URL | Description |
|---|---|---|
| Today | `/client` | Calories eaten vs goal (ring + macro bars), next workout, quick weigh-in, check-in reminder, current plan. Without a subscription: a "locked" screen with links to plans. |
| Food diary | `/client/diary?date=` | Day navigation; goal - food = remaining; macro bars; four meals. *Add food*: search the shared list (or recent foods), choose grams, save; create a new food; or **⚡ Quick add** calories and macros directly. **↺ Copy from yesterday** on every empty meal that had entries the day before. Tap an entry to edit or delete it. |
| Workouts | `/client/workouts` | Upcoming and past workouts with status and logged sets. *+ New* creates a self-made workout. |
| Workout | `/client/workouts/[id]` | For each exercise: target, trainer notes, previous performance, one row per set (kg + reps + ✓ to save). A **🏆 New personal record** banner appears when a set beats the best estimated 1RM. **⏱️ Rest timer**: a floating button opens a panel (presets 30 s - 3 min, ±15 s, start / pause / reset); when the panel is closed the countdown stays visible as a pill with its own pause / resume button; at the end it beeps and vibrates and *Start again* restarts it. Saving a set prepares the rest time set by the trainer (optionally starts it automatically). Add / remove sets, finish / skip / reopen the workout. Self-made workouts can be edited or deleted. |
| Plan a workout | `/client/workouts/new[?edit=id]` | Workout builder (same component as the trainer's). |
| Progress | `/client/progress` | Weight chart, add / edit / delete weigh-ins; **check-in**: front / side / back photo (camera on the phone) + weight + note, sent to the trainer's chat; check-in history; **personal records** table; 12-week report export. |
| Chat | `/client/chat` | Conversation with the current trainer: text messages and check-ins (with photos). New messages appear every 4 seconds; unread badge on the Chat tab and on the Today page. |
| For you | `/client/discover` | Trainers ranked by a score (Bayesian rating + goal match + proximity), with the same filters as the public search. |
| My plan | `/client/plan[?trainer=id]` | Current subscription, cancel, simulated checkout (with a trainer or tools only), payment history. |
| My profile | `/client/profile` | Personal details, nutrition goal (editable only on tools-only), **My reports** (status of the reports I sent), change password, log out. |

## Trainer area

| Page | URL | Description |
|---|---|---|
| Clients | `/trainer` | KPIs (active clients, net monthly revenue, rating, overdue check-ins) and a table with every client's last weight, 30-day change, average kcal vs goal, days logged, workouts done, next check-in. |
| Messages | `/trainer/chat` | All conversations with the last message and unread count (badge in the menu). |
| Conversation | `/trainer/chat/[id]` | Chat with one client; check-ins arrive with their photos, weight and note. |
| Client | `/trainer/clients/[id]` | Weight and calorie charts, **personal records**, upcoming / recent workouts, food diary by day, nutrition goal form + history, check-in schedule, check-ins, 💬 Chat button, PDF progress report. |
| New workout | `/trainer/clients/[id]/workouts/new` | Workout builder: name, date, notes, exercises (sets, reps, kg, rest, notes), reorder. |
| Workout | `/trainer/workouts/[id]` | What the client logged (reps, kg, volume per set); edit, duplicate to another date, delete. |
| Edit workout | `/trainer/workouts/[id]/edit` | Builder with the existing workout (logged sets are kept for exercises that stay). |
| Earnings | `/trainer/earnings` | Net / gross per month, platform fee of every payment, export PDF / Excel / CSV. |
| Exercise library | `/trainer/exercises` | Shared exercises by muscle group; add new ones, delete own unused ones. |
| My public profile | `/trainer/profile` | Edit profile and specialties, upload / delete transformations, change password. |

## Admin area

| Page | URL | Description |
|---|---|---|
| Moderation | `/admin/moderation` | Ticket queue (tabs Open / Resolved / Dismissed / All): what was reported (with a preview), by whom, why, how many open reports point to the same thing. Actions: start review, hide content, deactivate the account, resolve without action, dismiss, with a note for the reporter. Badge with the open count in the menu. |
| Dashboard | `/admin` | KPIs (users, subscriptions, MRR, revenue, fees), platform settings, *Run billing cycle*, verification of foods added by users (verify / hide / delete). |
| Data | `/admin/data` | All 27 tables grouped by area, with row counts. |
| Table | `/admin/data/[table]` | Generic CRUD: list with search and pagination, *+ New row*, *Edit*, *Delete*. Foreign keys are shown as names and edited with drop-downs. Database errors (constraint violations) are shown as messages. |
| Reports | `/admin/reports` | All reports, in PDF / Excel / CSV. |

## CRUD coverage per entity

Every entity has Create, Read, Update and Delete in the admin data pages
(`/admin/data/<table>`, configured in `web/lib/admin-tables.js`). In addition, the
role-specific pages cover the everyday operations:

| Entity | Create | Read | Update | Delete |
|---|---|---|---|---|
| users | register, admin | admin | profile pages, admin | admin |
| client_profiles / trainer_profiles | register | profile pages | profile pages | admin |
| sessions | log in | (every request) | - | log out, admin |
| cities, specialties, roles | admin | filters, forms | admin | admin |
| trainer_specialties | trainer profile | trainer cards | (junction table) | trainer profile |
| reviews | client on trainer page | trainer page | client (rewrite) | client, admin |
| transformations | trainer profile | trainer page | trainer (API), admin | trainer profile |
| platform_settings | (one row from fixtures) | admin dashboard | admin dashboard | - (not allowed) |
| subscriptions | checkout | My plan, dashboards | cancel, billing run | admin |
| payments | checkout, billing run | My plan, earnings | admin | admin |
| exercises | trainer library | builder, library | admin, author | library (author) |
| workouts / workout_exercises | builder (trainer, client) | workout pages | builder, status | trainer, client (own) |
| set_logs | workout logger | workout pages | logger (upsert) | logger |
| foods | diary *Create a new food* | food search | admin, author | admin, author |
| food_logs | diary (food, quick add, copy meal) | diary, trainer client page | diary | diary |
| nutrition_goals | trainer client page, tools-only client | diary, Today | (new row = new goal) | goal history |
| body_weight_logs | Today, Progress | Progress, charts | Progress | Progress |
| checkin_schedules | trainer client page, checkout | Progress, dashboards | trainer client page | trainer client page |
| checkins / checkin_photos | Progress (check-in form) | galleries, chat | admin | Progress (whole check-in), admin |
| conversations | first check-in (trigger), opening the chat | chat pages | read markers (opening the chat), admin | admin |
| messages | chat, check-in (trigger) | chat pages | hide (moderation), admin | admin, deleting the check-in |
| user_reports | ⚑ Report buttons (profile, review, transformation, chat message, client page) | Moderation queue, My reports | Moderation actions | admin |
