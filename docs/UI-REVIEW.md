# UI review (Web Interface Guidelines)

Review of the whole interface (`web/app`: client, trainer, admin and public pages, plus `web/components`)
against the [Vercel Web Interface Guidelines](https://github.com/vercel-labs/web-interface-guidelines/blob/434b7f91364665f2f733b310ec54809bf8f37937/command.md). API routes were not reviewed.

- Reviewed on commit `a2e5417` (2026-11-23). Line numbers below are for the current code (after `532c40e`).
- 26 findings, grouped by severity. Each has: where, what is wrong, proposed fix, what the user notices.

## Status

| # | Finding | Severity | Status |
|---|---|---|---|
| 1 | Labels not linked to their inputs | High | ✅ Fixed |
| 2 | Inputs with only a placeholder, no label | High | ✅ Fixed |
| 3 | Gray text below 4.5:1 contrast (light theme) | High | ✅ Fixed |
| 4 | Delete without confirmation | High | ✅ Fixed in `532c40e` |
| 5 | Modals not usable with the keyboard | High | ✅ Fixed |
| 6 | Errors and success messages not announced | Medium | ✅ Fixed |
| 7 | New chat messages not announced | Medium | ✅ Fixed |
| 8 | Times shown in the server time zone | Medium | ✅ Fixed in `532c40e` |
| 9 | Keyboard focus barely visible | Medium | ✅ Fixed |
| 10 | Selected state not exposed | Medium | ✅ Fixed |
| 11 | Arrows and emoji without an accessible name | Medium | ✅ Fixed |
| 12 | Check-in photo picker shows no focus | Medium | ✅ Fixed |
| 13 | Long text overflows bubbles / cards | Medium | ✅ Fixed |
| 14 | "Duplicate workout" can create two copies | Medium | ✅ Fixed in `532c40e` |
| 15 | Unsaved changes lost in the workout builder | Medium | ✅ Fixed in `532c40e` |
| 16 | Charts say nothing to screen readers | Medium | ✅ Fixed |
| 17 | "..." instead of "…" | Low | ✅ Fixed |
| 18 | Images without `width` / `height` | Low | ✅ Fixed |
| 19 | Numbers in tables not aligned | Low | ✅ Fixed |
| 20 | Missing `autoComplete` / `spellCheck` | Low | ✅ Fixed |
| 21 | `autoFocus` on mobile | Low | ✅ Fixed |
| 22 | `prefers-reduced-motion` ignored | Low | ✅ Fixed |
| 23 | Text buttons without a `hover` state | Low | ✅ Fixed |
| 24 | Touch settings and dark-mode `<select>` | Low | ✅ Fixed |
| 25 | `theme-color` follows the OS, not the chosen theme | Low | ✅ Fixed |
| 26 | No "Skip to content" link | Low | ✅ Fixed |

---

## 🔴 High

### 1. Labels not linked to their inputs — ✅ Fixed
- **Where:** `components/auth/RegisterForm.js:42-103`, `components/client/ClientProfileForm.js:15-44`,
  `components/trainer/TrainerProfileForm.js:22-45`, `components/GoalForm.js:32,37`,
  `components/WorkoutBuilder.js:95-131`, `components/admin/SettingsForm.js:13,17`,
  `components/trainer/ScheduleForm.js:22,26`
- **Problem:** the `<label>` sits next to the `<input>` but has no `htmlFor` and does not wrap it, so the browser
  does not know they belong together.
- **Fix:** give each input an `id` (with `useId()` where fields repeat, e.g. `WorkoutBuilder`) and set `htmlFor`
  on the label, or wrap the input in the label as `components/admin/DataTable.js:63` already does.
- **User impact (before):** a screen reader announced only "edit text"; clicking the "Email" label did not focus
  the field. Affected the registration form, the first screen every new user sees.
- **Fix applied:** every listed label has `htmlFor` and its field an `id` built with `useId()` (so two copies of
  a form on one page cannot clash); in `WorkoutBuilder` the per-row ids also include the row key.

### 2. Inputs with only a placeholder, no label — ✅ Fixed
- **Where:** `components/client/AddFood.js:82-87, 111-118, 127`, `components/client/CheckinUpload.js:56-57`,
  `components/PasswordForm.js:20-21`, `components/market/TrainerFilters.js:7-8, 24`,
  `components/trainer/ExerciseForm.js:15-19`, `components/trainer/TransformationUpload.js:15-17`,
  `components/client/WeightRow.js:31-33`, `components/client/DiaryEntry.js:41, 43`,
  `components/WorkoutBuilder.js:119, 138`, `components/admin/ModerationActions.js:17`,
  `components/market/ReviewForm.js:24`, `components/moderation/ReportButton.js:55`,
  `app/admin/data/[table]/page.js:35`
- **Problem:** the gray hint text ("kcal *", "P g", "Current password") disappears while typing and is not a
  reliable accessible name.
- **Fix:** add `aria-label` to each field (e.g. `aria-label="Protein (g)"`), as already done in
  `DiaryEntry.js:35-38` and `WorkoutLogger.js:30`; a visible label where there is room.
- **User impact (before):** in "Quick add" (4 small boxes) the user no longer knew which box was protein and which
  carbs once filled; on "Change password" it was unclear which field was the old and which the new password.
- **Fix applied:** "Quick add" and "Change password" now have visible labels above the fields ("kcal *",
  "Protein g", "Carbs g", "Fat g"; "Current password", "New password (min. 8)"), linked with `htmlFor`. Every
  other listed field (and the unlabeled `<select>`s next to them: specialty, muscle group, meal) has an
  `aria-label`; the placeholders stay as examples.

### 3. Gray text below 4.5:1 contrast in the light theme — ✅ Fixed
- **Where:** `text-slate-400` / `text-slate-300` in `components/chat/ChatView.js:105`,
  `components/moderation/ReportButton.js:44`, `components/client/WorkoutLogger.js:29, 65`,
  `components/client/AddFood.js:128`, `components/RecordsTable.js:18`, `components/admin/DataTable.js:9`,
  `components/ui.js:86`, `components/market/ReviewForm.js:22`
- **Problem:** `slate-400` (#a8916f) is about 2.9:1 on `surface` and 2.4:1 on `slate-100` (chat bubbles);
  `slate-300` is lower. Breaks the ≥ 4.5:1 rule in the design system. The dark theme is fine (~5:1).
- **Fix:** replace `text-slate-400` with `text-slate-500` (#75603f, ~5.9:1). Keep the lighter shade only for
  purely decorative marks (empty stars, "null" in `DataTable`).
- **User impact (before):** message times, the "⚑ Report" button, the "Previous" column and the set-table headers
  were hard to read, especially on a phone outdoors.
- **Fix applied:** `text-slate-400` → `text-slate-500` in `ChatView`, `ReportButton`, `WorkoutLogger` (2 places),
  `AddFood` and `RecordsTable`. Measured: light 5.7:1 on `surface`, 4.7:1 on `slate-100` (chat bubble), 5.1:1 on
  `slate-50`; dark 6.8 / 5.7 / 6.2:1 (dark `slate-400` on `slate-100` was only 4.3:1, so the dark theme improves
  too). The lighter shade is kept only for decorative marks: empty stars (`ui.js`, `ReviewForm`) and "null" in
  `DataTable`.

### 4. Delete without confirmation — ✅ Fixed in `532c40e`
- **Where:** `components/client/DiaryEntry.js:47-48`, `components/client/WeightRow.js:35-36`,
  `components/client/WorkoutLogger.js:84-85` ("Remove last set"), `components/trainer/ScheduleForm.js:31-32`
  ("Remove")
- **Problem:** one tap deleted the data for good; other places (`PhotoGallery`, `GoalForm`, `ActionButton`)
  already asked first.
- **Fix applied:** `window.confirm(...)` naming what is deleted ("Delete the weigh-in of Sun 22 Nov?",
  "Remove set 4 of Barbell Back Squat?") before calling the API.
- **User impact (before):** on a phone, "Delete" sits next to "Save"; a mis-tap removed a meal, a weigh-in or a
  logged set with no way back.
- **Verified:** Cancel sends no DELETE request; OK deletes.

### 5. Modals not usable with the keyboard — ✅ Fixed
- **Where:** `components/client/RestTimer.js:181-183`, `components/PhotoGallery.js:41-42`,
  `components/admin/DataTable.js:88-89`
- **Problem:** Escape does not close them, focus does not move inside and can leave to the page behind;
  `PhotoGallery` and `RowForm` have no `role="dialog"`; none has `aria-modal="true"` or
  `overscroll-behavior: contain`.
- **Fix:** `role="dialog" aria-modal="true"`, a `keydown` listener closing on `Escape`, focus on the first control
  when opening, `overscroll-contain` on the scrolling container. Simplest: native `<dialog>` with `showModal()`.
- **User impact (before):** an admin editing a row pressed Tab and landed on the table behind; on a phone,
  scrolling the long edit form also scrolled the page underneath.
- **Fix applied:** new shared `components/Modal.js` built on the native `<dialog>` opened with `showModal()`, used
  by the rest timer, the photo viewer and the admin row form. The browser makes the page behind inert (Tab stays
  inside, `aria-modal` is implicit), focuses the first control and turns Escape into a `cancel` event, which
  closes the window. The component adds: close on a backdrop click, focus back to the button that opened it,
  `overscroll-contain` and `overflow: hidden` on `<html>` while open (no page scroll behind), and an
  `aria-label` ("Rest timer", "Check-in photo, front, Sun 22 Nov", "Edit foods #98"). The old `fixed inset-0`
  overlays with `stopPropagation` are gone.

---

## 🟠 Medium

### 6. Errors and success messages not announced — ✅ Fixed
- **Where:** `components/api.js:52` (`ErrorText`), `components/api.js:75`, `components/client/WorkoutLogger.js:38`,
  `components/PasswordForm.js:23`, `components/client/CheckinUpload.js:61`, `components/moderation/ReportButton.js:41`
- **Problem:** the message appears but assistive technology is not told.
- **Fix:** `role="alert"` on `ErrorText` and error spans, `role="status"` on success messages. One change in
  `api.js` covers almost every form.
- **User impact (before):** a screen-reader user pressed "Save" and never learned it failed (e.g. weight out of
  range).
- **Fix applied:** `role="alert"` on `ErrorText` and on the error spans of `ActionButton` and `WorkoutLogger`
  (this covers every form that uses them); `role="status"` on "Password changed.", the check-in confirmation and
  "✓ Reported, thank you". In `PasswordForm` and `CheckinUpload` the status element is always rendered and only
  its text changes, so screen readers reliably pick up the update.

### 7. New chat messages not announced — ✅ Fixed
- **Where:** `components/chat/ChatView.js:95`
- **Problem:** the list updates every 4 seconds but is not a live region.
- **Fix:** `role="log" aria-live="polite"` on the message list container.
- **User impact (before):** screen-reader users did not hear that the trainer / client replied.
- **Fix applied:** the message list is `role="log" aria-live="polite"` with `aria-label="Messages with <name>"`
  (only new messages are read, not the whole history). It also got `overscroll-contain`.

### 8. Times shown in the server time zone — ✅ Fixed in `532c40e`
- **Where:** `lib/format.js` (`fmtDateTime`, used in `app/trainer/chat/page.js:24`,
  `app/admin/moderation/page.js:77, 82`) and `components/chat/ChatView.js` (`time()`)
- **Problem:** `toLocaleString` ran in the server's time zone; on a UTC host the times were 2–3 hours behind.
  In `ChatView` the server and the browser could render different text (hydration mismatch).
- **Fix applied:** `TIME_ZONE = "Europe/Bucharest"` exported from `lib/format.js` and passed as `timeZone` in
  `fmtDateTime` and in the chat `time()` (including the "is it today?" check).
- **User impact (before):** in the message list a trainer saw "11:12" for a message sent at 13:12. Not visible
  locally, because the server was the user's own computer.
- **Verified:** server started with `TZ=UTC`, browser in `America/New_York`: a message stored at 11:12 UTC shows
  "22 Nov, 13:12" in the trainer list and in the client chat, with no hydration error in the console.

### 9. Keyboard focus barely visible — ✅ Fixed
- **Where:** `app/globals.css:176` (`.input`: `outline-none` + `focus:ring-brand-100`), `app/globals.css:165`
  (`.btn` has no focus style)
- **Problem:** the `brand-100` ring (#ebd3cc) is ~1.3:1 on `surface`, practically invisible; buttons rely on the
  inconsistent browser default.
- **Fix:** `.input`: `focus-visible:ring-brand-500/40` instead of `focus:ring-brand-100`; in `@utility btn` add
  `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600`.
- **User impact (before):** keyboard users (trainer / admin on desktop) could not see which field was active.
- **Fix applied:** `.input` now shows a `brand-600` border and a `brand-500/40` ring on focus. One base rule in
  `app/globals.css` gives every link, button, `summary`, `[tabindex]` element, checkbox and radio a 2 px
  `brand-600` outline on `:focus-visible` (keyboard focus only, not mouse clicks). It is written with `:where()`
  in `@layer base`, so a component can still override it. `brand-600` is about 5:1 on the cream page in the
  light theme and above the 3:1 needed for a focus indicator in the dark theme.

### 10. Selected state not exposed — ✅ Fixed
- **Where:** `components/auth/RegisterForm.js:34` (client / trainer toggle), `components/market/ReviewForm.js:19-22`
  (`radiogroup` whose buttons are not radios), `components/client/RestTimer.js:205` (presets),
  `components/client/DiaryEntry.js:21` (expandable row), `components/nav.js:28, 56` and
  `app/admin/moderation/page.js:58` (tabs)
- **Problem:** selection is shown only with color.
- **Fix:** `aria-pressed={role === r}` on the toggle and presets; `role="radio" aria-checked={n === rating}` on
  the stars; `aria-expanded={editing}` on the diary row; `aria-current={active ? "page" : undefined}` on nav links.
- **User impact (before):** at registration a screen-reader user could not tell whether they were creating a
  client or a trainer account; on a review they did not know how many stars they gave.
- **Fix applied:** `aria-pressed` on the client / trainer toggle and on the rest-timer presets;
  `role="radio" aria-checked` on the stars, with the radio-group keyboard pattern (only the chosen star is in
  the Tab order, arrow keys change the rating); `aria-expanded` on the diary row; `aria-current="page"` on the
  bottom tab bar, the trainer / admin top menu and the moderation tabs (which also got an `aria-label`).

### 11. Arrows and emoji without an accessible name — ✅ Fixed
- **Where:** `app/trainer/clients/[id]/page.js:114, 116` ("←" / "→" links), `app/client/page.js:60, 69`,
  `app/admin/page.js:51`, `components/ui.js:97`
- **Problem:** the arrows are read as "left arrow"; decorative emoji are read aloud ("speech balloon").
- **Fix:** `aria-label="Previous day"` / `"Next day"` (as in `app/client/diary/page.js:35`) and `aria-hidden` on
  emoji spans.
- **User impact (before):** browsing a client's diary was confusing for a trainer using a screen reader.
- **Fix applied:** "Previous day" / "Next day" labels on the diary arrows of the trainer's client page;
  `aria-hidden` on the decorative emoji in the listed places (💬, 📸, ⚑, 🔒) and on emoji next to text (🌿, 👋,
  🎉, 🚫, ⚡ and the 📸 of a check-in in the chat).

### 12. Check-in photo picker shows no focus — ✅ Fixed
- **Where:** `components/client/CheckinUpload.js:41`
- **Problem:** the file input is `sr-only`, so it receives focus but the visible box (the label) does not change.
- **Fix:** `focus-within:ring-2 focus-within:ring-brand-500` on the `<label>`.
- **User impact (before):** with a keyboard you could not see which of the 3 boxes (Front / Side / Back) was
  selected.
- **Fix applied:** the box gets a solid `brand-600` border and a `brand-500/40` ring through `focus-within`.

### 13. Long text overflows bubbles / cards — ✅ Fixed
- **Where:** `components/chat/ChatView.js:104`, `app/trainers/[id]/page.js:58, 109`,
  `app/admin/moderation/page.js:24, 41, 78`, `components/market/TrainerCard.js:12`
- **Problem:** a long URL or a word without spaces does not wrap.
- **Fix:** `break-words` (or `[overflow-wrap:anywhere]`) on paragraphs with user-written text.
- **User impact (before):** a pasted link in the chat stuck out of the bubble and caused horizontal scrolling on
  a phone.
- **Fix applied:** `wrap-anywhere` (`overflow-wrap: anywhere`, Tailwind 4) on chat messages and check-in notes,
  the trainer bio and review comments, the reported text in moderation, and the trainer name / headline on the
  marketplace card. `anywhere` is used instead of `break-word` because it also lowers the element's minimum
  width, which matters inside flex rows.

### 14. "Duplicate workout" can create two copies — ✅ Fixed in `532c40e`
- **Where:** `components/trainer/DuplicateWorkout.js`
- **Problem:** no busy state, so "Copy" stayed enabled while the request was running.
- **Fix applied:** uses `useAction()` like the other forms; "Copy" and "Cancel" are disabled while busy and the
  button reads "Copying…".
- **User impact (before):** a double click created two identical workouts for the client.
- **Verified:** a double click sends one POST and creates one copy.

### 15. Unsaved changes lost in the workout builder — ✅ Fixed in `532c40e`
- **Where:** `components/WorkoutBuilder.js`
- **Problem:** no warning when leaving the page.
- **Fix applied:** a `dirty` flag set on the first change (form `onChange` and every row change). While dirty, a
  `beforeunload` handler covers reload / closing the tab, and a click listener asks for confirmation on links
  (Next `<Link>` navigation does not fire `beforeunload`). After a successful save the warning is turned off
  before the redirect.
- **User impact (before):** a trainer filled in 8 exercises, clicked "Messages" by mistake and lost everything.
- **Verified:** no warning without changes; after a change "Messages" and "← Back" ask to confirm and Cancel stays
  on the page; closing the tab shows the browser warning; "Save changes" redirects with no warning.

### 16. Charts say nothing to screen readers — ✅ Fixed
- **Where:** `components/charts.js:23, 57` (`aria-label="Line chart"` / `"Bar chart"`), `components/charts.js:104`
  (`MacroBar`)
- **Problem:** the label is generic; the macro bar has no progress role.
- **Fix:** a summary in `aria-label`, e.g. `` `Weight from ${first} to ${last}: ${y0} → ${y1} kg` ``; on `MacroBar`
  `role="progressbar" aria-valuenow={value} aria-valuemax={goal}`.
- **User impact (before):** someone who could not see the chart did not learn how the weight changed.
- **Fix applied:** `LineChart` and `BarChart` take a `title` (and `unit` for bars) and build the `aria-label`
  from the data, e.g. "Weight from 27 Sept to 20 Nov: 62.8 kg → 59.2 kg (lowest 59.1 kg, highest 62.8 kg)" and
  "Calories eaten, 20 days from 2 Nov to 21 Nov: average 1675 kcal, target 1550 kcal, 7 days more than 10%
  over". `MacroBar` is a `role="progressbar"` with `aria-valuenow` / `aria-valuemax` (the value is capped at the
  goal, `aria-valuetext` gives the real amount, e.g. "0 of 138 g"); without a goal it has no `aria-valuenow`.

---

## 🟢 Low

### 17. "..." instead of "…" — ✅ Fixed
- **Where:** `components/api.js:73`, `components/auth/LoginForm.js:34`, `components/auth/RegisterForm.js:56, 114`,
  `components/chat/ChatView.js:117`, `components/client/AddFood.js:127`, `components/client/CheckinUpload.js:59`,
  `components/client/ClientProfileForm.js:46`, `components/client/WeightQuickAdd.js:23`, `components/GoalForm.js:44`,
  `components/moderation/ReportButton.js:57`, `components/trainer/TrainerProfileForm.js:64`,
  `components/trainer/TransformationUpload.js:20`, `components/WorkoutBuilder.js:120, 145`,
  `components/admin/DataTable.js:54, 96`, `components/market/TrainerFilters.js:13`
- **Fix:** use "…" ("Saving…", "Search foods…"). In `ActionButton` (`api.js:73`) and `WeightQuickAdd.js:23` keep
  the label and append "…" instead of replacing it with "...", so the button keeps its width.
- **User impact:** typographic detail; the button "jumping" when it shrinks is slightly visible.
- **Fix applied:** every "..." in a label, placeholder or `<option>` is now "…" (17 places, including "Choose…",
  "Choose an exercise…" and "Distance from…"). `ActionButton` and `WeightQuickAdd` keep their label while busy
  and append "…" ("Save…"), so the button no longer shrinks to three dots.

### 18. Images without `width` / `height` — ✅ Fixed
- **Where:** the logo in `app/page.js:15`, `app/login/page.js:17`, `app/register/page.js:19` and every layout;
  `components/PhotoGallery.js:32, 43`; `components/chat/ChatView.js:30`; `components/market/TrainerCard.js:31-32`;
  `app/trainers/[id]/page.js:80-81`; `app/trainer/profile/page.js:37-38`; `app/admin/moderation/page.js:32-33`
- **Fix:** `width={28} height={28}` on the logo. Photos already have `aspect-*`, so layout shift is small.
  `loading="lazy"` is missing in `app/trainer/profile/page.js:37-38` and `app/admin/moderation/page.js:32-33`.
- **User impact:** barely visible; the moderation page loads every photo at once, including those below the fold.
- **Fix applied:** the logo has `width` / `height` matching its size (28, 32 or 48) on every page and layout. The
  before / after and check-in thumbnails got `width` / `height` in their aspect ratio (300 × 400 or 400 × 300; the
  CSS still sets the real size), and the photos in `app/trainer/profile` and `app/admin/moderation` are now
  `loading="lazy"`. Two images are left without a size on purpose: the check-in preview, which fills its box
  (`absolute inset-0`), and the full-size photo in the viewer, whose ratio is not known in advance.

### 19. Numbers in tables not aligned — ✅ Fixed
- **Where:** `app/trainer/earnings/page.js:45-66`, `app/trainer/page.js:44`, `components/RecordsTable.js:8`,
  `components/ui.js:37` (`Stat`)
- **Fix:** `tabular-nums` on `.table` (`app/globals.css:180`) and on the `Stat` value.
- **User impact:** amounts in columns shift slightly and are harder to compare.
- **Fix applied:** `tabular-nums` on `.table` (so every table) and on the `Stat` value. On the Earnings page the
  number columns (payments, gross, fee, net, amount, "You get") are also right-aligned, with their headers, and
  do not wrap, so the amounts line up digit by digit.

### 20. Missing `autoComplete` / `spellCheck` — ✅ Fixed
- **Where:** `components/auth/RegisterForm.js:43` (`autoComplete="name"`), `components/auth/RegisterForm.js:82`
  (`"bday"`), `components/auth/LoginForm.js:27` and `components/auth/RegisterForm.js:47` (`spellCheck={false}`),
  `components/client/ClientProfileForm.js:16`
- **User impact:** the browser does not autofill the name; the email may be underlined as misspelled.
- **Fix applied:** `autoComplete="name"` on the full name (register, client and trainer profile), `"bday"` on the
  birth date (register, client profile), `"sex"` on the sex select, and `spellCheck={false}` on the email in
  login and register.

### 21. `autoFocus` on mobile — ✅ Fixed
- **Where:** `components/client/AddFood.js:84, 102, 127`
- **Problem:** on a phone the keyboard opens at once and covers half the screen.
- **Fix:** probably intentional for search; keep it only on the search field (`:127`) and drop it on grams and
  quick add.
- **User impact:** minor; the "Recent" list is hidden by the keyboard.
- **Fix applied:** `autoFocus` is kept only on "Search foods"; removed from the grams field and from kcal in
  "Quick add".

### 22. `prefers-reduced-motion` ignored — ✅ Fixed
- **Where:** `components/chat/ChatView.js:72` (`behavior: "smooth"`)
- **Fix:** `behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"`.
- **User impact:** people sensitive to motion get animated scrolling on every new message.
- **Fix applied:** the chat scrolls to the newest message without animation when reduced motion is on. A rule in
  `app/globals.css` also shortens every transition and animation to almost zero in that case (button and color
  transitions included).

### 23. Text buttons without a `hover` state — ✅ Fixed
- **Where:** `components/client/AddFood.js:69, 145, 148, 151`, `components/client/WeightRow.js:23`,
  `components/client/WorkoutLogger.js:82, 84`, `components/GoalForm.js:55`, `components/PhotoGallery.js:21`
- **Fix:** `hover:underline` (or the existing `.link` class).
- **User impact:** on desktop it is not obvious they are clickable.
- **Fix applied:** `hover:underline` on the listed text buttons ("+ Add food", "Quick add calories", "Create a new
  food", "Close", "← back", weight "Edit", "+ Add set"); the red delete links ("Remove last set", goal and photo
  delete) use `enabled:hover:underline`, so they do not underline while disabled.

### 24. Touch settings and dark-mode `<select>` — ✅ Fixed
- **Where:** `app/globals.css:88` and `:176`
- **Problem:** no `touch-action: manipulation` (small tap delay on some phones); `.input` sets no `color`, so a
  native `<select>` in dark mode on Windows can show dark text on a dark background.
- **Fix:** in `body` add `touch-action: manipulation; -webkit-tap-highlight-color: transparent;`; in `.input` add
  `text-slate-900`.
- **User impact:** buttons in the workout logger react more slowly to quick taps.
- **Fix applied:** `body` has `touch-action: manipulation` and a transparent tap highlight; `.input` sets
  `text-slate-900`, so fields and native `<select>`s always use the theme's text color (`color-scheme: dark`
  was already set for the dark theme).

### 25. `theme-color` follows the OS, not the chosen theme — ✅ Fixed
- **Where:** `app/layout.js:13-16`
- **Problem:** if the user picks "Dark" while the OS is light, the browser bar on the phone stays cream.
- **Fix:** update `<meta name="theme-color">` in `applyTheme()` (`components/ThemeToggle.js:20`).
- **User impact:** visual detail on mobile.
- **Fix applied:** the two `viewport.themeColor` entries (one per OS scheme) are gone. The theme script in
  `app/layout.js`, which already runs before the page is painted, now creates one `<meta name="theme-color">`
  with the color of the theme in use, and `applyTheme()` in `ThemeToggle` updates it. The colors live in
  `lib/theme.js` (`THEME_COLOR`, equal to `--color-page` of each theme). Simply updating the tags Next.js renders
  was not enough: after a client-side navigation Next.js re-added its tags with the OS colors, and a `<meta>`
  rendered by React in `<head>` got a second copy during hydration, so the bar went back to cream. A tag
  created by the script is not touched by React or Next.js.

### 26. No "Skip to content" link — ✅ Fixed
- **Where:** `app/trainer/layout.js:21`, `app/admin/layout.js:21`
- **Fix:** `<a href="#main" className="sr-only focus:not-sr-only …">Skip to content</a>` and `id="main"` on `<main>`.
- **User impact:** keyboard users tab through the whole menu on every page.
- **Fix applied:** a "Skip to content" link is the first element in the trainer, admin and client layouts. It is
  hidden until it receives keyboard focus (new `.skip-link` class in `app/globals.css`), then shows in the top-left
  corner; it jumps to `<main id="main" tabIndex={-1}>`, which receives the focus, so the next Tab goes to the
  first control of the page.

---

## Verification of 1, 2, 3, 6

Checked in the running app (`npm run dev`) with a Playwright script driving Edge, once with
`prefers-color-scheme: light` and once with `dark` (theme "Auto"), on a 420 px wide viewport:

| Form | Fields with an accessible name | Label click focuses field | Text < 4.5:1 | Message announced |
|---|---|---|---|---|
| Register (client) | 8 / 8 | 8 / 8 | none | `role="alert"`: "This value already exists (users_email_key)." |
| Register (trainer) | 10 / 10 | 8 / 8 (+ 2 wrapped checkboxes) | none | (same form) |
| Login | 2 / 2 | 2 / 2 | none | `role="alert"`: "Wrong email or password." |
| Quick add | 5 / 5 | 4 / 4 | none | — |
| Change password | 2 / 2 | 2 / 2 | none | `role="alert"`: "The current password is wrong."; `role="status"`: "Password changed." |

Identical results in both themes. The contrast check compared the computed text color of every visible label,
paragraph and button in the form with its nearest opaque background. Screenshots confirmed the new visible labels
in "Quick add" and "Change password" fit on a phone in both themes.

## Verification of 5, 7, 9, 10, 11, 12, 13, 16

Checked in the running app (`npm run dev`) with a Playwright script driving Edge (420 px wide for the client,
1280 px for the admin), plus screenshots of the three modals in the light and dark themes:

| Check | Result |
|---|---|
| Rest timer (`/client/workouts/13`), opened with Enter | modal `<dialog>`, focus on "Close"; 30 × Tab: focus never left the window; page scroll locked; Escape closes and focus returns to "Open rest timer"; a backdrop click also closes |
| Photo viewer (`/client/progress`) | focus inside, 0 / 30 Tab leaks, Escape closes, focus back on the thumbnail |
| Admin edit form (`/admin/data/foods`) | focus starts on the first editable field ("name"), 0 / 30 Tab leaks, Escape closes, focus back on "Edit"; at 390 × 600 the long `users` form scrolls inside the dialog while the table behind does not move; "Cancel" closes |
| Keyboard focus, login page | 6 / 6 focusable elements show a visible ring (outline ≥ 2 px or a box-shadow ring) |
| Keyboard focus, diary page | 14 / 14 |
| Chat (client01 ↔ trainer) | list is `role="log" aria-live="polite"`; the client's message reached the trainer, the trainer's reply reached the client by polling after 1.8 s |
| Long message without spaces | a 330-character URL stays inside the bubble (285 px wide) on both sides; no horizontal overflow in the list or the page |

The Next.js dev-tools button (dev only) was left out of the focus count.

## Verification of 17–26

Checked in the running app (`npm run dev`) with a Playwright script driving Edge (420 px wide for the client,
1280 px for the trainer):

| Check | Result |
|---|---|
| 25, OS light: theme button Auto → Light → Dark → Auto | `theme-color` #fbeed2 → #fbeed2 → #17120d → #fbeed2 |
| 25, OS dark: Auto → Light → Dark → Auto | #17120d → #fbeed2 → #17120d → #17120d |
| 25, Dark chosen on a light OS (and the reverse): reload, then client-side navigation Today → Diary | one `theme-color` tag, color of the chosen theme in both cases; no console errors |
| 25, Auto: OS scheme changed while the page is open | the tag follows the OS |
| 21, Diary → "+ Add food" | focus on "Search foods"; after picking a food the grams field is not focused |
| 26, `/trainer/earnings`, first Tab | "Skip to content" visible (133 × 36 px); Enter moves focus to `<main>` |
| 19, Earnings | `font-variant-numeric: tabular-nums`, amounts right-aligned |
| 22, `prefers-reduced-motion: reduce` | `.btn-primary` transition 0.01 ms |
| 24 | `body` `touch-action: manipulation` |
| 18 | 0 images without `width` on Today, Diary, Workouts, Earnings |

Today, Diary, Workouts (client01) and Earnings (trainer01) were also screenshot in the light and dark themes: no
horizontal overflow, no console errors, correct page background in each theme.

## Found while verifying 17–26 (fixed)

- **Active tab in the client bottom bar hard to see (light theme):** the active label (`brand-700`, #6e4a47) and
  the others (`slate-500`, #75603f) look almost the same, so only the colored icon showed the current page.
  `components/nav.js` now marks the active tab with three cues besides color: a 3 px `brand-700` bar at the top
  of the tab, a `brand-100` pill behind the icon and bold text. Checked at 390 px wide in both themes on Today,
  Diary, Workouts and Chat (the unread badge still fits next to the pill).
- **"Payments received" on Earnings stopped at 50:** it counted the rows of "Latest payments", which has
  `LIMIT 50`. It now adds up the monthly counts, so it covers every payment. Checked: trainer06 shows 18, the
  same as `count(*)` in the database (no trainer has more than 50 payments in the seed).
- **"This month (net)" on Earnings showed an older month:** it took the most recent month with payments, so a
  trainer with no payment yet this month saw last month's amount under "This month". It now shows the current
  month (computed by the database, in the same time zone as the monthly grouping) and 0 when there is no
  payment. Checked: trainer04 (last payment in October) shows "0.00 RON, 2026-11" in both themes; trainer01 still
  shows 432.00 RON for 2026-11.

## Code review of the unpushed commits (fixed)

A code review of `origin/main..HEAD` found 8 issues; all are fixed and were checked in the browser (Playwright
with Edge, on the dev server and on a production build), with the test data removed afterwards.

1. **Duplicate could still make two copies:** `busy` turned false when the request ended, while `router.push`
   was still loading the new page. A `done` state and a ref keep "Copy" disabled until the page changes.
   Checked: a click and a `requestSubmit()` right after the response create only one copy.
2. **No browser bar color when storage is blocked:** the `theme-color` tag was created inside the same `try` as
   the `localStorage` read. Only the read is in `try/catch` now. Checked with a `localStorage` that throws.
3. **Focus lost after picking a food:** focus now moves to the grams field (or to kcal for Quick add).
4. **Unsaved-changes guard:** in-page links (`#main`) no longer ask. Back/Forward could not be stopped from
   `popstate`, because the Next.js router handles it first and renders the other page. *(A history "guard" entry
   was tried here and later replaced by a saved draft, see the second code review below.)*
5. / 7. **Days and months in UTC:** database sessions now use Europe/Bucharest (`lib/db.js`), like the UI;
   `fmtDate` and `today()` use the same zone (see DECISIONS 43). Checked: 23:30 UTC on 30 Nov groups into
   December; "This month" and the payment dates match the Romanian day.
6. **"✓ Reported" not announced:** the `role="status"` region is always rendered and only its text changes.
8. **Modal closed on a drag to the backdrop:** it closes only when the press also started on the backdrop.

## Second code review (`4a45666..HEAD`, fixed)

1. / 2. **Back-button guard removed, draft instead.** The history guard (an extra entry pushed on top, so Back
   could ask) had two problems: with no earlier page in the tab (new tab, bookmark), Back + OK did nothing and
   the warnings were already removed; and Next.js rewrites the current history entry on refresh and same-URL
   navigations, which dropped the marker. All `history` / `popstate` code is gone. `WorkoutBuilder` now saves
   the whole form (name, date, notes and exercise rows; the first three are now controlled inputs) to
   `localStorage` on every change, under a key per user and per workout or client
   (`fc-workout-draft:<user>:edit-<id>` / `:new-for-<client>` / `:new`, set by the page). When the page opens
   and a draft exists, a box offers **Continue draft** or **Discard** (focus then moves to the Name field).
   The draft is removed after Save, on Discard, and when the user confirms leaving through a link. Every storage
   access is in `try/catch`: with storage blocked the form works, just without drafts. The warnings for links,
   reload and closing the tab stay.
3. **`SET TIME ZONE` errors were swallowed.** The `SET` now runs (awaited) the first time a connection is taken
   from the pool, before any query on it. If it fails, the error is logged, the connection is destroyed with
   `client.release(err)`, and one new connection is tried. `query()` takes a client itself for this (and
   releases it with the error on failure, like `pool.query`).
4. **"Copying…" after coming back:** not reproducible (the page remounts on Back), but the lock is now reset
   when the component is unmounted or hidden.
5. **`perf.mjs` used UTC:** it now sets the same time zone, so its `CURRENT_DATE` matches the app.
6. **Age in the server's zone:** `age()` compares `YYYY-MM-DD` parts with today's date in Romanian time.
7. **Focus after "← back" in Add food:** not a bug. The search field has `autoFocus`, so it gets focus again
   when the list comes back (also after Quick add → Back and Create → Cancel). No change.
8. **Focus lost after reporting:** after "Send report" focus moves to the "✓ Reported" message
   (`tabIndex={-1}`, not a Tab stop); after "Cancel" it goes back to the Report button.

Checked with Playwright (Edge, 1280 px; Add food at 390 px) as trainer01, client01 and client23:

- edit a workout, change the name and sets, press Back: no dialog, the page changes; open the form again: the
  box offers the draft, the form still shows the saved values, **Continue draft** restores name and sets;
  Save removes the draft and the box is not shown again. **Discard** keeps the saved values and removes the
  draft. A hard reload of the page also offers it. The same on both "new workout" pages.
- "← Back" link with changes: Cancel stays, OK leaves and removes the draft; reload shows the browser warning.
- `localStorage` that throws on every call: the form saves normally.
- Add food, Report (Cancel and Send), Duplicate + Back, the age on the client page: as described above.
- `SET TIME ZONE` failing once (simulated): the error is logged, the pool opens a new connection, the query
  runs in `Europe/Bucharest`; later queries reuse the connection without a new `SET`.

Test data created by the checks (a report, a duplicated workout, a changed set count) was removed afterwards.

## Chat scrolled under the header (fixed)

Opening a chat scrolled the whole window by 590–714 px, so the top of the chat card went under the header (client
and trainer, desktop and phone). Two causes:

- The always-present `sr-only` status of the Report button (fix 6 of the code review above) is
  `position: absolute`. The message list was not positioned, so these spans were not clipped by it: they sat at
  their place in the long message content and stretched the page to ~1500 px. The list is now `relative`.
- `scrollIntoView()` on an element at the end of the list scrolled every scrollable ancestor, including the
  window. The list now scrolls itself (`scrollTo` on the list).

Checked with Playwright at 1280 px and 390 px, as client02 and trainer01: the window stays at 0, the page is as
tall as the screen, and the list ends on the last message, on load and after sending a message.

## Summary

The app is solid: theming is centralized, filters and tabs are in the URL, and most deletions ask for
confirmation. Form accessibility (1, 2), the gray text below the 4.5:1 contrast required by the design system (3)
and the unannounced messages (6) are fixed. The second batch fixed keyboard use of the modals (5), visible focus
(9, 12), the screen-reader gaps (7, 10, 11, 16) and long text overflowing (13). The third batch
fixed the low-severity findings (17–26): typography, image sizes, aligned numbers, autofill, motion, hover states,
touch, the browser bar color and a skip link. No findings remain open.
The data-loss risks (4, 15), the time-zone bug (8) and the double duplicate (14) are fixed in `532c40e`.
