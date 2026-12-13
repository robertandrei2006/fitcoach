# Stage 0 - Project topic

## Domain

**FitCoach** is an online fitness coaching platform. It connects **personal
trainers** with **clients** and gives both of them the tools they need to work
together remotely or in person.

The app is a web application that also works as a mobile app in the browser
(mobile-first layout for clients, who use the trackers every day on their phone).

## Actors (roles)

| Role | What they do |
|---|---|
| **Client** | Finds a trainer, subscribes, logs food, workouts, body weight and check-in photos. |
| **Trainer** | Has a public profile, receives clients, plans workouts, sets calorie goals and the check-in frequency, follows every client's statistics. |
| **Admin** | Manages the whole platform: users, data in every table, commission, food list moderation, billing, reports. |

## Main features

**Client**
- *For you* feed: trainers ranked for the client's goal and location.
- Search trainers with filters: distance from a city, rating, price, specialty, online / in person, sorting.
- Trainer profile: rating, reviews, transformations (before / after photos), specialties, price.
- Subscription (simulated payment): with a trainer, or a cheaper *tools only* plan.
- Calorie tracker (like MyFitnessPal): daily diary by meal, shared food list, macros, goal vs eaten,
  **quick add** of calories / macros without a food, **copy a meal from yesterday** with one tap.
- Workouts: the plan from the trainer; for every set the client enters reps and kg; previous performance is shown;
  a **new personal record** is announced when the estimated 1RM beats the previous best.
- Body weight log with a chart, **check-ins** (1-3 photos from the camera + weight + note), personal records table.
- **Chat with the trainer**: every check-in appears automatically in the conversation, the trainer answers there.
- Reviews for trainers he worked with, 12-week progress report (PDF / Excel / CSV).
- **Report** a trainer profile, a review, a transformation or a chat message; follow the status under *My reports*.

**Trainer**
- Dashboard with every client: weight trend, average calories vs goal, workouts done, next check-in, unread messages.
- Messages: one conversation per client, check-ins arrive there with the photos.
- Client page: charts, food diary, workouts with the logged sets, check-in photos.
- Workout builder (exercises, sets, reps, kg, rest), edit, duplicate to another date.
- Calorie / macro goals with history, check-in schedule (every N days).
- Public profile, specialties, transformations, shared exercise library, earnings.

**Admin**
- **Moderation queue**: reports from users handled like tickets (open -> in review -> resolved / dismissed):
  hide the content, deactivate the account, or close without action; duplicates are closed together.
- Generic CRUD on all 27 tables, platform settings (commission %, tools-only price).
- Moderation of the foods added by users, simulated monthly billing run.
- Reports: platform revenue, trainer leaderboard, food usage, trainer earnings, client progress.

## Business rules

1. A client has at most **one active subscription** (partial unique index).
2. `WITH_TRAINER` subscriptions have a trainer, `TOOLS_ONLY` ones do not (CHECK).
3. From every payment of a `WITH_TRAINER` subscription the platform keeps the
   commission percentage set by the admin; `TOOLS_ONLY` payments go 100% to the platform.
   The percentage is **stored on each payment**, so changing it never rewrites the past.
4. Without an active subscription a client cannot use the tools (diary, workouts, progress).
5. A trainer sees only the clients with an active subscription to him.
6. A client can review a trainer only if he had a subscription with him, once per trainer (trigger + UNIQUE).
7. The trainer rating is the average of the reviews, kept up to date by a trigger.
8. The food list is shared: anyone can add foods, the admin verifies, edits, hides or deletes them.
   A food used in a diary cannot be deleted, only hidden.
9. One weigh-in per day per client, one log per set (UNIQUE + upsert).
10. Check-in photos are private: only the client, his trainer and the admin can open them.
11. A diary entry is either a food with grams or a quick add with calories (never both, never none).
12. A check-in is posted in the chat only if the client has a trainer; only the two participants can write in a
    conversation, and only while the subscription is active.
13. A report points to exactly one thing (account, review, transformation or message); a user cannot report
    himself or his own content, nor report the same thing twice while the first report is open.
    Hidden content stays in the database (moderation can be undone) and hidden reviews do not count in the rating.
