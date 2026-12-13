// Formatting helpers shared by server and client components.

export const GOALS = {
  lose_fat: "Lose fat",
  build_muscle: "Build muscle",
  maintain: "Maintain",
  performance: "Performance",
};

export const MEALS = ["breakfast", "lunch", "dinner", "snack"];
export const MEAL_LABELS = { breakfast: "Breakfast", lunch: "Lunch", dinner: "Dinner", snack: "Snacks" };

export const MUSCLE_GROUPS = ["chest", "back", "legs", "glutes", "shoulders", "arms", "core", "cardio"];

// "Good morning" / "Good afternoon" / "Good evening", by the hour in Romanian time
export function greeting() {
  const h = Number(new Date().toLocaleString("en-GB", { hour: "2-digit", hour12: false, timeZone: TIME_ZONE }));
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export function money(value, currency = "RON") {
  return `${Number(value ?? 0).toFixed(2)} ${currency}`;
}

export function round(value, digits = 0) {
  const f = 10 ** digits;
  return Math.round(Number(value ?? 0) * f) / f;
}

// Dates and times are always shown in Romanian time: server components run in the server's
// time zone (often UTC when hosted), so without this the hours, days and months would be wrong.
// The database sessions use the same zone (lib/db.js).
export const TIME_ZONE = "Europe/Bucharest";

// Today in Romanian time as 'YYYY-MM-DD'
export function todayIso() {
  return new Date().toLocaleDateString("en-CA", { timeZone: TIME_ZONE });
}

// 'YYYY-MM-DD' -> 'Mon, 17 Nov'. A timestamp (Date or ISO string with a time) is shown as its
// day in Romanian time; a plain date has no time zone, so noon UTC keeps it on the same day.
export function fmtDate(value, opts = { weekday: "short", day: "numeric", month: "short" }) {
  if (!value) return "-";
  const plainDate = typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
  const d = new Date(plainDate ? `${value}T12:00:00Z` : value);
  return d.toLocaleDateString("en-GB", { ...opts, timeZone: TIME_ZONE });
}

export function fmtDateTime(value) {
  if (!value) return "-";
  return new Date(value).toLocaleString("en-GB", { timeZone: TIME_ZONE, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

// Adds n days to 'YYYY-MM-DD'
export function addDays(isoDate, n) {
  const d = new Date(`${isoDate}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function daysBetween(a, b) {
  return Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000);
}

// Age in full years on today's date in Romanian time. Both dates are compared as 'YYYY-MM-DD' parts,
// so neither the server's time zone nor the hour changes the result.
export function age(birthDate, today = todayIso()) {
  if (!birthDate) return null;
  const [by, bm, bd] = String(birthDate).slice(0, 10).split("-").map(Number);
  const [ty, tm, td] = today.split("-").map(Number);
  let a = ty - by;
  if (tm < bm || (tm === bm && td < bd)) a -= 1;
  return a;
}

export function initials(name = "") {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("");
}
