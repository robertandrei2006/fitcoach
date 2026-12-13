import { queryOne, query } from "@/lib/db";
import { route, json, readJson, HttpError } from "@/lib/http";
import { requireUser, checkPassword, hashPassword } from "@/lib/auth";
import { str } from "@/lib/validate";

// Change own password: requires the current password.
export const PUT = route(async (request) => {
  const user = await requireUser();
  const body = await readJson(request);
  const current = str(body.current_password, "Current password", { max: 200 });
  const next = str(body.new_password, "New password", { min: 8, max: 200 });

  const row = await queryOne("SELECT password_hash FROM users WHERE id = $1", [user.id]);
  if (!(await checkPassword(current, row.password_hash))) throw new HttpError(400, "The current password is wrong.");

  await query("UPDATE users SET password_hash = $1 WHERE id = $2", [await hashPassword(next), user.id]);
  return json({ ok: true });
});
