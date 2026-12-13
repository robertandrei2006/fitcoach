import { transaction } from "@/lib/db";
import { route, json, readJson } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { str, int, oneOf, date } from "@/lib/validate";

// The client edits his own profile
export const PUT = route(async (request) => {
  const user = await requireUser(["client"]);
  const b = await readJson(request);
  await transaction(async (db) => {
    await db.query("UPDATE users SET full_name = $2 WHERE id = $1", [user.id, str(b.full_name, "Full name", { max: 100 })]);
    await db.query(
      `UPDATE client_profiles SET city_id = $2, birth_date = $3, sex = $4, height_cm = $5, goal = $6
       WHERE user_id = $1`,
      [
        user.id,
        int(b.city_id, "City", { required: false }),
        date(b.birth_date, "Birth date", { required: false }),
        oneOf(b.sex, "Sex", ["F", "M"], { required: false }),
        int(b.height_cm, "Height", { required: false, min: 100, max: 250 }),
        oneOf(b.goal, "Goal", ["lose_fat", "build_muscle", "maintain", "performance"]),
      ]
    );
  });
  return json({ ok: true });
});
