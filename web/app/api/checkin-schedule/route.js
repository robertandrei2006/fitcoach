import { queryOne, query } from "@/lib/db";
import { route, json, readJson } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { resolveClientId } from "@/lib/access";
import { int, date, today } from "@/lib/validate";

// The trainer decides every how many days the client sends check-in photos.
export const PUT = route(async (request) => {
  const user = await requireUser(["trainer"]);
  const b = await readJson(request);
  const clientId = await resolveClientId(user, b.client_id);
  const schedule = await queryOne(
    `INSERT INTO checkin_schedules (client_id, trainer_id, every_n_days, start_date)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (client_id) DO UPDATE
        SET trainer_id = EXCLUDED.trainer_id, every_n_days = EXCLUDED.every_n_days, start_date = EXCLUDED.start_date
     RETURNING *`,
    [clientId, user.id, int(b.every_n_days, "Every N days", { min: 1, max: 60 }), date(b.start_date || today(), "Start date")]
  );
  return json({ schedule });
});

export const DELETE = route(async (request) => {
  const user = await requireUser(["trainer"]);
  const clientId = await resolveClientId(user, new URL(request.url).searchParams.get("client_id"));
  await query("DELETE FROM checkin_schedules WHERE client_id = $1", [clientId]);
  return json({ ok: true });
});
