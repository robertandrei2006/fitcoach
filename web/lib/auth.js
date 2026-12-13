import crypto from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { query, queryOne } from "./db";
import { HttpError } from "./http";

// ---------------------------------------------------------------------
// Explicit authentication (Stage 3)
//  - passwords: bcrypt hash (cost 10, random salt inside the hash)
//  - sessions:  random 32-byte token in an HttpOnly cookie,
//               only its SHA-256 hash is stored in the `sessions` table
// ---------------------------------------------------------------------

const COOKIE = "fc_session";
const SESSION_DAYS = 7;
const BCRYPT_COST = 10;

export const HOME_BY_ROLE = { admin: "/admin", trainer: "/trainer", client: "/client" };

const sha256 = (text) => crypto.createHash("sha256").update(text).digest("hex");

export const hashPassword = (password) => bcrypt.hash(password, BCRYPT_COST);
export const checkPassword = (password, hash) => bcrypt.compare(password, hash);

export async function createSession(userId) {
  const token = crypto.randomBytes(32).toString("hex");
  await query(
    `INSERT INTO sessions (user_id, token_hash, expires_at)
     VALUES ($1, $2, now() + make_interval(days => $3))`,
    [userId, sha256(token), SESSION_DAYS]
  );
  await query("UPDATE users SET last_login_at = now() WHERE id = $1", [userId]);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, // page JavaScript cannot read it (limits XSS damage)
    sameSite: "lax", // not sent on cross-site POSTs (basic CSRF protection)
    secure: process.env.COOKIE_SECURE === "true",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 3600,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await query("DELETE FROM sessions WHERE token_hash = $1", [sha256(token)]);
  jar.delete(COOKIE);
}

// The logged-in user or null. `cache` = run at most once per request,
// even if the layout and the page both call it.
export const getUser = cache(async () => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  return queryOne(
    `SELECT u.id, u.email, u.full_name, r.name AS role
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     JOIN roles r ON r.id = u.role_id
     WHERE s.token_hash = $1 AND s.expires_at > now() AND u.is_active`,
    [sha256(token)]
  );
});

// For API routes: 401 if not logged in, 403 if the role is not allowed.
export async function requireUser(roles) {
  const user = await getUser();
  if (!user) throw new HttpError(401, "You must be logged in.");
  if (roles && !roles.includes(user.role)) throw new HttpError(403, "You are not allowed to do this.");
  return user;
}

// For pages: redirect to /login or to the user's own area.
export async function requirePageUser(roles) {
  const user = await getUser();
  if (!user) redirect("/login");
  if (roles && !roles.includes(user.role)) redirect(HOME_BY_ROLE[user.role]);
  return user;
}
