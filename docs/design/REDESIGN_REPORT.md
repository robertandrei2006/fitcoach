# Redesign report: "warm minimal"

Visual redesign of FitCoach following `docs/design/` (DESIGN.md, `screens/*.png`, mockups). Only the UI changed:
no API route, SQL, schema, seed, auth or `.env.local` change, no new runtime dependency (Playwright was added
as a devDependency in stage 1, at your request, for `npm run shots`).

Every stage was checked with `npm run build`, `npm run lint` and `npm run shots` (390×844 and 1280×900, light and
dark, plus the 360 px overflow, 44 px target and accessible-name checks). The final run of every stage reports
**no issues**. Screenshots are in `web/shots/stage2` … `web/shots/stage5` (gitignored).

## What was done, per stage

| Stage | Commit | What |
|---|---|---|
| Mockups | `7bed7d7` | `docs/design` committed as-is |
| 1. Tokens, fonts, base | `6db31b6` | Light + dark tokens in `globals.css` (`@theme` / `:root.dark`), Fraunces + Manrope via `next/font`, stroke icon set, base components (`ui.js`, `controls.js`, `nav.js`), theme switch kept (`fc-theme`), landing / login / register restyled, `npm run shots` |
| 1b. Contrast | `c6a0c13` | `faint` darkened to 4.5:1 in the light theme |
| 2. Client app | `f69625c` | Today, Diary, Workouts, workout in progress, Progress, Chat, Find your coach, coach profile, client profile (Auto / Light / Dark switch), My plan; floating pill tab bar; token-only charts; GoalForm macro check (4P + 4C + 9F vs calories, warning when more than 10 kcal off) |
| 3. Trainer, laptop | `f5e4ece` | Pill top nav + avatar menu (theme, log out); dashboard; client page with Overview / Workouts / Nutrition tabs; workout editor; Messages as list + chat; Earnings; Exercise library; My profile with preview card |
| 4. Trainer, phone | `8709ca2` | Below 768 px: bottom pill nav (Clients, Messages, Earnings, Profile); detail screens hide it and show a back button + bottom action bar; numbers typed directly (no ± buttons) |
| 5. Admin | `407d5b9` | Same layout, tokens only, pill nav, icons instead of emoji, old `TopNav` removed |

## Where pages still differ from the mockups, and why

- **Features the mockups show but the app does not have** (not part of this work, left as
  follow-ups): chat photos/videos, form-check video with timestamped comments, auto-progression ("Ready for
  57.5 kg"), "keep the macro split" and training-day calories, exercise demo videos, private client notes,
  "Nudge", read receipts, one-exercise-at-a-time workout screen. The pages leave these out instead of showing
  dead controls.
- **Trainer dashboard numbers:** "Earned this month" uses the same function as the Earnings page
  (`getTrainerEarnings`), and the workouts tile counts the last 14 days ("Workouts · last 14 days"), not this
  week as in the mockup.
- **Client page, Overview:** the check-in card shows the latest check-in with "Reply in chat" (replies go through
  the chat) and the check-in schedule form; on a phone the stat tiles come first, as in the mockup.
- **Workout editor:** one line per exercise with a select, four number fields and up/down/remove buttons; no
  drag handles, no collapsed rows, no library side panel (the exercise is picked in the select).
- **Exercise library:** icon tiles instead of video thumbnails; no "Upload video" banner.
- **Chips** are drawn at 34 px as in the mockups, inside a 44 px touch area, so rows of chips are spaced a
  little further apart.
- **Earnings** has an extra "Table: gross, fee and net per month" disclosure, so the old monthly table is still
  there.
- **Rating number** next to the star uses the text color, not the honey `carbs` color, which fails 4.5:1 on
  surface.

## Design questions and answers

1. Chips: **answered**, drawn at 34 px with a 44 px touch area.
2. Workout logger: **answered**, keep the list; one-at-a-time is a follow-up.
3. Dashboard numbers: **answered**, "Earned this month" now comes from the Earnings page's query.
4. "Reply to check-in": **answered**, the button is "Reply in chat".
5. Client page on a phone: **answered**, stat tiles first on phones (layout only).
6. Exercise library: **answered**, keep filtering on the page.
7. Exercise library from My profile on a phone: **answered**, fine.
8. Theme switch: **answered**, keep it where it is.
9. `db-setup` on `npm start`: **answered**, keep it for local development; before deploying to Vercel,
   migrations become a separate deliberate step.

## Screenshots to look at first

All paths are under `web/shots/`.

1. `stage2/client__390x844__light.png`: client Today (ring, next workout, pill nav)
2. `stage2/client-workouts-13__390x844__dark.png`: workout in progress, dark theme
3. `stage2/client-chat__390x844__light.png`: chat bubbles and composer
4. `stage4/trainer__1280x900__light.png`: trainer dashboard on a laptop
5. `stage4/trainer-clients-12__1280x900__light.png`: client page, Overview tab
6. `stage4/trainer-clients-12-tab-nutrition__1280x900__light.png`: Nutrition tab with the goal form
7. `stage4/trainer-chat-1__1280x900__dark.png`: Messages, list + chat, dark theme
8. `stage4/trainer__390x844__light.png`: trainer on a phone (bottom pill nav)
9. `stage4/trainer-workouts-13-edit__390x844__light.png`: workout editor on a phone
10. `stage5/admin__1280x900__light.png`: admin dashboard

The production server is running on http://localhost:3000 with the final build (the last commit on `main`).
