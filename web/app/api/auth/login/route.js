import { query } from "@/lib/db";
import { route, json, readJson, HttpError } from "@/lib/http";
import { checkPassword, createSession, HOME_BY_ROLE } from "@/lib/auth";
import { email as vEmail, str } from "@/lib/validate";

// A valid bcrypt hash used when the email does not exist, so the response
// time is the same (an attacker cannot find out which emails are registered).
const DUMMY_HASH = "$2b$10$IxOjI5mHVGL4Dn3.Eazd3OzOdZBtDceWek72/3GRFyMNEIuwfKvpC";

export const POST = route(async (request) => {
  const body = await readJson(request);
  const email = vEmail(body.email);
  const password = str(body.password, "Password", { max: 200 });

  const [user] = await query(
    `SELECT u.id, u.password_hash, u.is_active, r.name AS role
     FROM users u JOIN roles r ON r.id = u.role_id
     WHERE u.email = $1`,
    [email]
  );

  const ok = await checkPassword(password, user?.password_hash ?? DUMMY_HASH);
  // Same message for "unknown email" and "wrong password"
  if (!user || !ok) throw new HttpError(401, "Wrong email or password.");
  if (!user.is_active) throw new HttpError(403, "This account is deactivated.");

  await createSession(user.id);
  return json({ home: HOME_BY_ROLE[user.role] });
});
