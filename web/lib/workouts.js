import { queryOne } from "./db";
import { HttpError } from "./http";
import { canAccessClient, getActiveSubscription } from "./access";
import { str, int, num, date } from "./validate";

// Validates the body sent by the workout builder
export function parseWorkout(b) {
  const exercises = Array.isArray(b.exercises) ? b.exercises : [];
  if (exercises.length === 0) throw new HttpError(400, "Add at least one exercise.");
  if (exercises.length > 30) throw new HttpError(400, "A workout can have at most 30 exercises.");
  return {
    name: str(b.name, "Workout name", { max: 100 }),
    scheduled_date: date(b.scheduled_date, "Date"),
    notes: str(b.notes, "Notes", { required: false, max: 2000 }),
    exercises: exercises.map((e, i) => ({
      id: e.id ? int(e.id, "Exercise row") : null,
      exercise_id: int(e.exercise_id, `Exercise #${i + 1}`),
      target_sets: int(e.target_sets, `Sets (#${i + 1})`, { min: 1, max: 20 }),
      target_reps: int(e.target_reps, `Reps (#${i + 1})`, { min: 1, max: 100 }),
      target_weight_kg: num(e.target_weight_kg, `Weight (#${i + 1})`, { required: false, min: 0, max: 1000 }),
      rest_seconds: int(e.rest_seconds, `Rest (#${i + 1})`, { required: false, min: 0, max: 900 }),
      notes: str(e.notes, `Notes (#${i + 1})`, { required: false, max: 255 }),
    })),
  };
}

// Inserts / updates the exercises of a workout inside a transaction (db = client).
// Existing rows (with id) are updated, so already logged sets are kept;
// rows that disappeared are deleted (their sets are deleted by ON DELETE CASCADE).
export async function saveExercises(db, workoutId, exercises) {
  const keepIds = exercises.filter((e) => e.id).map((e) => e.id);
  await db.query(
    "DELETE FROM workout_exercises WHERE workout_id = $1 AND NOT (id = ANY($2::int[]))",
    [workoutId, keepIds]
  );
  // Move the remaining rows out of the way, so the UNIQUE (workout_id, position)
  // constraint is not violated while positions are renumbered.
  await db.query("UPDATE workout_exercises SET position = position + 1000 WHERE workout_id = $1", [workoutId]);

  for (const [i, e] of exercises.entries()) {
    const values = [e.exercise_id, i + 1, e.target_sets, e.target_reps, e.target_weight_kg, e.rest_seconds, e.notes];
    if (e.id) {
      const { rowCount } = await db.query(
        `UPDATE workout_exercises
         SET exercise_id = $3, position = $4, target_sets = $5, target_reps = $6,
             target_weight_kg = $7, rest_seconds = $8, notes = $9
         WHERE id = $1 AND workout_id = $2`,
        [e.id, workoutId, ...values]
      );
      if (rowCount === 0) throw new HttpError(400, "Invalid exercise row.");
    } else {
      await db.query(
        `INSERT INTO workout_exercises (workout_id, exercise_id, position, target_sets, target_reps,
                                        target_weight_kg, rest_seconds, notes)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [workoutId, ...values]
      );
    }
  }
}

// Loads a workout and checks that `user` may see it. With { edit: true } it also
// checks that he may change its plan (the trainer, or the client for self-made workouts).
export async function loadWorkout(user, id, { edit = false } = {}) {
  const w = await queryOne("SELECT * FROM workouts WHERE id = $1", [id]);
  if (!w || !(await canAccessClient(user, w.client_id))) throw new HttpError(404, "Workout not found.");
  if (user.role === "client") {
    const sub = await getActiveSubscription(user.id);
    if (!sub) throw new HttpError(402, "You need an active subscription.");
    if (edit && w.trainer_id !== null) throw new HttpError(403, "This workout was created by your trainer.");
  }
  return w;
}
