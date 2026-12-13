import { query, transaction } from "@/lib/db";
import { route, json, readJson } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { getWorkoutDetail } from "@/lib/data";
import { loadWorkout, parseWorkout, saveExercises } from "@/lib/workouts";
import { idParam, oneOf } from "@/lib/validate";

export const GET = route(async (request, { params }) => {
  const user = await requireUser();
  const id = idParam((await params).id);
  await loadWorkout(user, id);
  return json(await getWorkoutDetail(id));
});

// Two kinds of update:
//  { status: 'done' | 'skipped' | 'planned' }  -> the client marks the workout
//  full body from the builder                   -> the trainer (or the client for self-made workouts)
export const PUT = route(async (request, { params }) => {
  const user = await requireUser();
  const id = idParam((await params).id);
  const b = await readJson(request);

  if (b.status && !b.exercises) {
    await loadWorkout(user, id);
    const status = oneOf(b.status, "Status", ["planned", "done", "skipped"]);
    await query(
      `UPDATE workouts SET status = $2::varchar,
              completed_at = CASE WHEN $2::varchar = 'done' THEN now() END
       WHERE id = $1`,
      [id, status]
    );
    return json({ ok: true });
  }

  await loadWorkout(user, id, { edit: true });
  const w = parseWorkout(b);
  await transaction(async (db) => {
    await db.query("UPDATE workouts SET name = $2, scheduled_date = $3, notes = $4 WHERE id = $1",
      [id, w.name, w.scheduled_date, w.notes]);
    await saveExercises(db, id, w.exercises);
  });
  return json({ ok: true });
});

export const DELETE = route(async (request, { params }) => {
  const user = await requireUser();
  const id = idParam((await params).id);
  await loadWorkout(user, id, { edit: true });
  await query("DELETE FROM workouts WHERE id = $1", [id]); // exercises and sets: ON DELETE CASCADE
  return json({ ok: true });
});
