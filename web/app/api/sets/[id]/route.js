import { queryOne, query } from "@/lib/db";
import { route, json, HttpError } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { idParam } from "@/lib/validate";

export const DELETE = route(async (request, { params }) => {
  const user = await requireUser(["client"]);
  const id = idParam((await params).id);
  // The set must belong to a workout of this client
  const row = await queryOne(
    `SELECT sl.id FROM set_logs sl
     JOIN workout_exercises we ON we.id = sl.workout_exercise_id
     JOIN workouts w ON w.id = we.workout_id
     WHERE sl.id = $1 AND w.client_id = $2`,
    [id, user.id]
  );
  if (!row) throw new HttpError(404, "Set not found.");
  await query("DELETE FROM set_logs WHERE id = $1", [id]);
  return json({ ok: true });
});
