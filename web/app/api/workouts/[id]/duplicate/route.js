import { transaction } from "@/lib/db";
import { route, json, readJson } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { loadWorkout } from "@/lib/workouts";
import { idParam, date } from "@/lib/validate";

// Copies a workout (with its exercises, without the logged sets) to another date.
// INSERT ... SELECT copies the rows inside the database.
export const POST = route(async (request, { params }) => {
  const user = await requireUser(["trainer", "client"]);
  const id = idParam((await params).id);
  await loadWorkout(user, id, { edit: true });
  const b = await readJson(request);
  const newDate = date(b.scheduled_date, "Date");

  const newId = await transaction(async (db) => {
    const { rows } = await db.query(
      `INSERT INTO workouts (client_id, trainer_id, name, scheduled_date, notes)
       SELECT client_id, trainer_id, name, $2, notes FROM workouts WHERE id = $1
       RETURNING id`,
      [id, newDate]
    );
    await db.query(
      `INSERT INTO workout_exercises (workout_id, exercise_id, position, target_sets, target_reps,
                                      target_weight_kg, rest_seconds, notes)
       SELECT $2, exercise_id, position, target_sets, target_reps, target_weight_kg, rest_seconds, notes
       FROM workout_exercises WHERE workout_id = $1`,
      [id, rows[0].id]
    );
    return rows[0].id;
  });
  return json({ id: newId }, 201);
});
