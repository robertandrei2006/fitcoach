import { transaction } from "@/lib/db";
import { route, json, readJson } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { str, num, int, bool } from "@/lib/validate";

// The trainer edits his public profile and his specialties (M:N table).
export const PUT = route(async (request) => {
  const user = await requireUser(["trainer"]);
  const b = await readJson(request);
  const specialtyIds = (Array.isArray(b.specialty_ids) ? b.specialty_ids : []).map((x) => int(x, "Specialty"));

  await transaction(async (db) => {
    await db.query("UPDATE users SET full_name = $2 WHERE id = $1", [user.id, str(b.full_name, "Full name", { max: 100 })]);
    await db.query(
      `UPDATE trainer_profiles
       SET headline = $2, bio = $3, city_id = $4, price_monthly = $5, years_experience = $6,
           offers_online = $7, offers_in_person = $8, accepting_clients = $9
       WHERE user_id = $1`,
      [
        user.id,
        str(b.headline, "Headline", { max: 120 }),
        str(b.bio, "Bio", { required: false, max: 2000 }),
        int(b.city_id, "City"),
        num(b.price_monthly, "Price", { min: 1, max: 100000 }),
        int(b.years_experience ?? 0, "Years of experience", { min: 0, max: 60 }),
        bool(b.offers_online),
        bool(b.offers_in_person),
        bool(b.accepting_clients),
      ]
    );
    // Replace the set of specialties: delete the ones not selected, insert the new ones
    await db.query("DELETE FROM trainer_specialties WHERE trainer_id = $1 AND NOT (specialty_id = ANY($2::smallint[]))",
      [user.id, specialtyIds]);
    await db.query(
      `INSERT INTO trainer_specialties (trainer_id, specialty_id)
       SELECT $1, unnest($2::smallint[]) ON CONFLICT DO NOTHING`,
      [user.id, specialtyIds]
    );
  });
  return json({ ok: true });
});
