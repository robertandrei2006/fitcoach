# FitCoach design: "warm minimal"

The visual reference for the redesign. Every screen is in `docs/design/screens/` (PNG) and `docs/design/html/` (static HTML with the exact styles; open in a browser, links between screens work). The mockups use demo data from the seed: Ioana Georgescu (client01) and Andrei Popescu (trainer01).

**Rule zero:** the mockups are the target *look*. Behaviour, data and permissions stay exactly as they are in the app today. Where a mockup shows a feature the app does not have yet, see "Not built yet" at the end. Do not build those in the redesign pass.

## Tokens

### Colors

| Token | Hex | Use |
|---|---|---|
| `bg` | `#f8f1e4` | Page background |
| `bg-header` | `#fbf6ec` | Laptop top bar, input fills on cards |
| `surface` | `#fffcf7` | Cards, bottom nav, inputs on the page background |
| `surface-sunk` | `#f3ebdd` | Stepper/field fill, secondary chips, icon buttons |
| `track` | `#efe5d4` | Progress tracks, photo placeholders, segmented-control background |
| `border` | `#eadfcb` | Card and nav borders |
| `divider` | `#f0e6d6` | Lines between rows inside a card |
| `border-strong` | `#d9cbb4` | Outline buttons, chip outlines |
| `text` | `#2e2418` | Main text |
| `text-body` | `#4a3b28` | Long text, notes, inactive top-nav links |
| `muted` | `#75603f` | Labels, secondary text, inactive icons |
| `faint` | `#7f6a4a` | Placeholders, timestamps (was `#a08a69`, 3.2:1; darkened to 5.05:1 on surface, 4.6:1 on bg) |
| `cocoa` | `#504027` | Primary dark: active nav pill, hero cards, dark buttons |
| `on-cocoa` | `#fbeed2` | Text on cocoa |
| `on-cocoa-muted` | `#d9c6ae` | Secondary text on cocoa |
| `peach` | `#fcceab` | Kicker text and accents on cocoa, CTA inside cocoa cards |
| `mauve` | `#8a5f5b` | Primary action buttons, progress ring, focused inputs, links hover |
| `mauve-dark` | `#6e4a47` | Link color, text on light mauve |
| `mauve-soft` | `#f3e4df` | "New / to review" chip background |
| `sage` | `#5c5933` | Success: done sets, toggles on, "on track", positive deltas |
| `sage-soft` | `#ecebd9` | Success chip and suggestion banner background |
| `alert` | `#b5533f` | Unread dot and badge |
| `alert-dark` / `alert-soft` | `#9c3f2d` / `#f5ddd5` | "Quiet 5 days" chip, warning icon tile |
| `protein` / `carbs` / `fat` | `#6f8fa8` / `#c99a3e` / `#b86f6a` | Macro bars and dots, always in this order |

Avatar tiles use soft pairs: `#ebd3cc/#6e4a47`, `#e3e2cc/#5c5933`, `#f0e1c7/#75603f`, `#dfe6ec/#4a6579`
(the last text color was `#4f6b80`, 4.45:1, darkened to pass 4.5:1).

### Dark theme

Same token names, dark values. Switched by the class `dark` on `<html>` (Auto / Light / Dark, see
`components/ThemeToggle.js`). Values marked † were picked during the implementation (not in the brief) and are
**to review**; the contrast column is the text pair the token is used for (WCAG ratio, ≥ 4.5 required).

| Token | Light | Dark | Text contrast (dark) |
|---|---|---|---|
| `bg` | `#f8f1e4` | `#1b1611` | text 14.7 |
| `bg-header` | `#fbf6ec` | `#211b15` | muted 7.1 |
| `surface` | `#fffcf7` | `#2a221a` | text 12.8, body 10.2, muted 6.5 |
| `surface-sunk` | `#f3ebdd` | `#342a20` | text 11.5, muted 5.8 |
| `track` | `#efe5d4` | `#3a2f24` | text 10.7, muted 5.4 |
| `border` / `divider` / `border-strong` | `#eadfcb` / `#f0e6d6` / `#d9cbb4` | `#3d3226` / `#342b21` / `#54462f` | (lines) |
| `text` / `text-body` / `muted` | `#2e2418` / `#4a3b28` / `#75603f` | `#f3e7d3` / `#ddcfb8` / `#b8a486` | see above |
| `faint` | `#7f6a4a` | `#94826a` | 4.2 (light 5.05): placeholders and timestamps only |
| `cocoa` / `on-cocoa` (active nav pill, active chips, dark buttons, chart goal line) | `#504027` / `#fbeed2` | `#f1dcc0` / `#2a2016` | 12.0 |
| `on-cocoa-muted` † | `#d9c6ae` | `#5e4b35` | 6.2 on cocoa |
| `hero` / `hero-kicker` / `on-hero` / `on-hero-muted` | `#504027` / `#fcceab` / `#fbeed2` / `#d9c6ae` | `#3b2d1f` / `#fcceab` / `#fbeed2` / `#d9c6ae` | 9.2 / 11.6 / 8.0 |
| `mauve` / `on-mauve` (primary button) | `#8a5f5b` / `#ffffff` | `#c99590` / `#1b1611` | 7.0 |
| `link` | `#6e4a47` | `#e3b1aa` | 8.3 on surface |
| `mauve-dark` † (text on mauve-soft) | `#6e4a47` | `#e3b1aa` | 6.7 |
| `mauve-soft` | `#f3e4df` | `#40302b` | |
| `sage` / `sage-soft` | `#5c5933` / `#ecebd9` | `#aaa66e` / `#2f2e1d` | 6.3 on surface, 5.5 on sage-soft |
| `alert` / `on-alert` † | `#b5533f` / `#ffffff` | `#e5826b` / `#1b1611` | 5.8 on surface |
| `alert-dark` † / `alert-soft` | `#9c3f2d` / `#f5ddd5` | `#f0a08c` / `#3f2620` | 6.7 |
| `protein` / `carbs` / `fat` | `#6f8fa8` / `#c99a3e` / `#b86f6a` | `#8fb0c9` / `#ddb25c` / `#d08a84` | (bars) |
| `toggle-off` † | `#e0d3bd` | `#54462f` | (control) |
| `chart-bar` † | `#e6d6bf` | `#4a3c2c` | (bars) |
| `segment` † (selected segment, = surface in light) | `#fffcf7` | `#4d3f2d` | text 8.3 |
| `avatar-1` † | `#ebd3cc` / `#6e4a47` | `#45302d` / `#f0c9c2` | 8.1 |
| `avatar-2` † | `#e3e2cc` / `#5c5933` | `#34331f` / `#d6d29f` | 8.3 |
| `avatar-3` † | `#f0e1c7` / `#75603f` | `#3d3020` / `#e6cfa6` | 8.4 |
| `avatar-4` † | `#dfe6ec` / `#4a6579` | `#24323c` / `#b9d0e2` | 8.3 |
| shadows `card` / `float` | soft brown (above) | `0 12px 32px rgba(0,0,0,0.35)` | |

Why `segment` exists: in dark mode `surface` is darker than `track`, so a `surface` pill looked pressed in
instead of selected.

### Where the tokens live

`web/app/globals.css`: light values in `@theme` (Tailwind 4 creates `bg-surface`, `text-muted`, `border-border`,
`bg-cocoa`, `shadow-card` …), dark values for the same variables under `:root.dark`. Components use only these
classes. The older Tailwind names (`slate-*`, `brand-*`, `sage-*`, `red-*`, `page`) point at the new tokens
until every page is restyled. Fonts come from `next/font/google` in `app/layout.js` (`--font-fraunces`,
`--font-manrope`).

### Type

- **Fraunces 500** (`next/font/google`, opsz axis): page titles (32 px phone, 40 px laptop), card titles (19–22 px), big numbers (22–46 px).
- **Manrope** 400/500/600/700: everything else. Body 14 px, secondary 12–13 px, kickers 12 px / 600 / letter-spacing 1.5px / uppercase / `muted`.
- Numbers in tables and timers: `font-variant-numeric: tabular-nums`.

### Shape and depth

- Radius: hero cards 24–28, cards 20–22, inner tiles 14–18, inputs/buttons 12–18, pills and chips 999.
- Card shadow (only on the main card of a screen): `0 12px 32px rgba(46,36,24,0.06)`. Floating nav and bottom bars: `0 8px 24px rgba(46,36,24,0.08)`.
- Spacing: phone side padding 24 px, gaps 14–20 px; laptop content max-width 1200 px, padding 40 px.

### Motion

Tokens in `app/globals.css`, used by CSS and by `lib/motion.js` (`play()`, Web Animations API); no hard-coded timings.

- Durations: `--duration-fast` 160 ms (press, small exits, color), `--duration-base` 220 ms (pills, knobs, sheet exit, list entrances), `--duration-slow` 300 ms (modal entrances, bars, rings, chart reveal).
- Curves: `--ease-out` `cubic-bezier(0.23, 1, 0.32, 1)` for everything entering, leaving or answering a press; `--ease-in-out` `cubic-bezier(0.77, 0, 0.175, 1)` for things moving across the screen (nav pill, segmented thumb, toggle knob); `--ease-drawer` `cubic-bezier(0.32, 0.72, 0, 1)` for the rest timer sheet. No ease-in anywhere: its slow start delays the moment the user is watching.
- Exits mirror the entrance but are shorter (modal 160 ms, sheet 220 ms) and never block a click: the dialog closes at once and an inert copy plays the exit.
- Transform and opacity only (clip-path for the sliding pill and chart reveal, stroke-dashoffset on the two small rings are the exceptions). Pressable elements scale to 0.97 (cards 0.985).
- Reduced motion: nothing moves; modals, the backdrop and new list items keep a 160 ms opacity fade. Checked by `npm run check:motion`.
- Hover effects only under `@media (hover: hover) and (pointer: fine)`.

## Components

- **Phone bottom nav (client and trainer):** floating pill, margin `14px 18px 20px`, `surface` with `border` and the nav shadow. Active item = cocoa pill with icon + label (`on-cocoa`); other items = 44×44 icon-only links with `aria-label`, stroke `muted`. Client tabs: Today, Diary, Workouts, Progress, Chat, Coaches. Trainer tabs: Clients, Messages (count badge), Earnings, Profile. Hidden on detail screens (workout in progress, coach profile, client detail, video review, edit workout), which show a round back button instead and a floating action bar at the bottom.
- **Laptop top nav (trainer):** brand in Fraunces left, then the same pill idea horizontally; active link is the cocoa pill.
- **Cards:** `surface`, radius 20–24, no border; rows inside separated by `divider`.
- **Hero card:** cocoa background with a peach kicker (e.g. "TODAY · 18:00", "2 CHECK-INS TO REVIEW", "Earned in November").
- **Buttons:** primary = mauve, white text, height 44–54; dark = cocoa; outline = `border-strong` 1.5px on `surface`. Dashed `border-strong` outline for "Add workout / Add exercise".
- **Chips:** pill, 11–12 px bold. Filters: active cocoa, inactive outlined.
- **Segmented control:** `track` background pill, selected item = `surface` with a small shadow (client detail tabs Overview / Workouts / Nutrition).
- **Inputs:** fill `bg-header` or `surface-sunk`, border `border`, radius 12–14; focus border mauve. Numbers are typed directly, no ±50 steppers for calories. Steppers (− value +) only for small integers like sets/reps on the phone.
- **Toggles:** 46×28, on = sage, off = `#e0d3bd`.
- **Charts:** line = mauve 2.5 px with 8% area fill; bars = `#e6d6bf`, highlighted/current = mauve; goal line dashed cocoa with a cocoa label. Always an `aria-label` with the numbers.
- **Icons:** inline stroke icons, 2 px stroke, round caps (lucide-style). No emoji anywhere in the UI.
- **Theme switch:** round 44×44 icon button (monitor / sun / moon) cycling Auto → Light → Dark in headers and on
  login; a segmented Auto / Light / Dark control on profile pages. Choice stored in `localStorage["fc-theme"]`.

Fixed bottom bars use `BottomBar.js` (measures the bar, sets `--fc-bottom-bar`; `body` pads by it, safe-area
included). Implemented in `web/components/`: `ui.js` (Card, HeroCard, Button, Chip, Badge, Field, Input, StatTile with
`tone="hero"` / `size="lg"`, Avatar, Stars, Empty, Kicker, PageHeader, BackButton and ActionBar for phone detail
screens), `controls.js` (Toggle, SegmentedControl, link mode for tabs), `nav.js` (PillNavBottom, PillNavTop,
LogoutButton), `charts.js` (LineChart, BarChart, MonthBars, Ring, Macros), `chat/ConversationList.js`,
`icons.js` (Icon), `ThemeToggle.js` (ThemeToggle, ThemeSwitch). CSS classes in `globals.css`: `.card`,
`.card-main`, `.hero`, `.btn-*`, `.icon-btn`, `.input`, `.chip` (34 px pill drawn by `::before` inside a 44 px touch area), `.switch` (a native checkbox drawn
as a switch, works in plain forms), `.menu` (`<details>` dropdown), `.table`.

## Screen map (mockup → route)

| Mockup | Route |
|---|---|
| client-01-today | `/client` |
| client-02-diary | `/client/diary` |
| client-03-workouts | `/client/workouts` (and plan info from `/client/plan`) |
| client-04-workout-in-progress | `/client/workouts/[id]` |
| client-05-progress | `/client/progress` |
| client-06-chat, client-07-chat-photo-video | `/client/chat` |
| client-08-find-a-coach | `/client/discover`, `/trainers` |
| client-09-coach-profile | `/trainers/[id]` |
| trainer-laptop-01-dashboard / trainer-phone-01-home | `/trainer` |
| trainer-laptop-02..04 / trainer-phone-02..06 | `/trainer/clients/[id]` (tabs), `/trainer/workouts/[id]`, `/trainer/workouts/[id]/edit`, `/trainer/clients/[id]/workouts/new` |
| trainer-laptop-05 / trainer-phone-07, 08 | `/trainer/chat`, `/trainer/chat/[id]` |
| trainer-laptop-06 / trainer-phone-09 | `/trainer/earnings` |
| trainer-laptop-07 | `/trainer/exercises` |
| trainer-laptop-08 | `/trainer/profile` |

Trainer pages are one responsive layout: below 768 px they follow the `trainer-phone-*` mockups (bottom pill nav), above it the `trainer-laptop-*` ones. Login, register, client profile and admin pages have no mockup: restyle them with the same tokens and components.

## Rules

- Touch targets at least 44×44 px. Visible focus ring (mauve) on every interactive element.
- Text contrast at least 4.5:1: `muted` and `faint` only on `bg`/`surface`, never on `track` for important text.
- No horizontal scroll at 360 px wide.
- Active nav item has `aria-current="page"`; icon-only links have `aria-label`.
- Nutrition goals must add up: `4·protein + 4·carbs + 9·fat` = the calorie goal (±10 kcal). Show "Adds up to N kcal" or a warning when it doesn't.

## Not built yet (shown in mockups, separate features later)

Photos and videos in chat; form-check video with comments at a timestamp and 0.5× playback; auto-progression suggestions ("Ready for 57.5 kg"); "Keep the macro split" when calories change and +150 kcal on training days; exercise demo videos in the library; private notes on a client; "Nudge" button; "Accepting new clients" toggle; profile preview card. In the redesign, leave space for them only where the current app already has the data; otherwise skip them and list them as follow-ups.
