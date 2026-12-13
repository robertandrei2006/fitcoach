import { HttpError } from "./http";
import { todayIso } from "./format";

// Small input validators. They throw HttpError(400) with a clear message.
// The database CHECK constraints validate again (defense in depth).

const bad = (msg) => {
  throw new HttpError(400, msg);
};
const empty = (v) => v === undefined || v === null || v === "";

export function str(v, field, { required = true, max = 255, min = 0 } = {}) {
  if (empty(v)) return required ? bad(`${field} is required.`) : null;
  const s = String(v).trim();
  if (required && s.length === 0) bad(`${field} is required.`);
  if (s.length < min) bad(`${field} must have at least ${min} characters.`);
  if (s.length > max) bad(`${field} must have at most ${max} characters.`);
  return s;
}

export function num(v, field, { required = true, min = -Infinity, max = Infinity, integer = false } = {}) {
  if (empty(v)) return required ? bad(`${field} is required.`) : null;
  const n = Number(v);
  if (!Number.isFinite(n)) bad(`${field} must be a number.`);
  if (integer && !Number.isInteger(n)) bad(`${field} must be a whole number.`);
  if (n < min || n > max) bad(`${field} must be between ${min} and ${max}.`);
  return n;
}

export const int = (v, field, opts = {}) => num(v, field, { ...opts, integer: true });

export function date(v, field, { required = true } = {}) {
  if (empty(v)) return required ? bad(`${field} is required.`) : null;
  const s = String(v);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(Date.parse(s))) bad(`${field} must be a date (YYYY-MM-DD).`);
  return s;
}

export function oneOf(v, field, allowed, { required = true } = {}) {
  if (empty(v)) return required ? bad(`${field} is required.`) : null;
  if (!allowed.includes(v)) bad(`${field} must be one of: ${allowed.join(", ")}.`);
  return v;
}

export const bool = (v) => v === true || v === "true" || v === "on" || v === 1 || v === "1";

export function email(v) {
  const s = str(v, "Email").toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s)) bad("Email is not valid.");
  return s;
}

// Route parameter like /api/foods/[id]
export function idParam(v) {
  const n = Number(v);
  if (!Number.isInteger(n) || n <= 0) throw new HttpError(404, "Not found.");
  return n;
}

// Today as YYYY-MM-DD in Romanian time (TIME_ZONE), whatever the server's time zone
export function today() {
  return todayIso();
}
