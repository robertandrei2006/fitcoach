import { queryOne } from "@/lib/db";
import { route, json, readJson, HttpError } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { loadWorkout } from "@/lib/workouts";
import { idParam, int, num } from "@/lib/validate";

// The client logs (or corrects) one set: reps x weight.
// Upsert on UNIQUE (workout_exercise_id, set_number). Answers whether it is a new personal record.
export const POST = route(async (request, { params }) => {
  const user = await requireUser(["client"]);
  const workoutId = idParam((await params).id);
  await loadWorkout(user, workoutId);
  const b = await readJson(request);
  const weId = int(b.workout_exercise_id, "Exercise");

  const belongs = await queryOne(
    `SELECT we.exercise_id, e.name FROM workout_exercises we JOIN exercises e ON e.id = we.exercise_id
     WHERE we.id = $1 AND we.workout_id = $2`,
    [weId, workoutId]
  );
  if (!belongs) throw new HttpError(400, "This exercise is not part of the workout.");

  const set = await queryOne(
    `INSERT INTO set_logs (workout_exercise_id, set_number, reps, weight_kg)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (workout_exercise_id, set_number)
       DO UPDATE SET reps = EXCLUDED.reps, weight_kg = EXCLUDED.weight_kg, logged_at = now()
     RETURNING *`,
    [weId, int(b.set_number, "Set", { min: 1, max: 20 }), int(b.reps, "Reps", { min: 0, max: 100 }),
     num(b.weight_kg ?? 0, "Weight", { min: 0, max: 1000 })]
  );

  // Personal record? Compare this set's estimated 1RM with the best of all the
  // OTHER sets of the same exercise (view v_set_performance, Epley formula).
  let record = null;
  if (set.reps > 0 && set.weight_kg > 0) {
    const r = await queryOne(
      `SELECT round($3::numeric * (1 + $4::numeric / 30.0), 1) AS e1rm,
              (SELECT max(e1rm) FROM v_set_performance
                WHERE client_id = $1 AND exercise_id = $2 AND set_log_id <> $5) AS previous_best`,
      [user.id, belongs.exercise_id, set.weight_kg, set.reps, set.id]
    );
    if (r.previous_best !== null && r.e1rm > r.previous_best) {
      record = { exercise: belongs.name, e1rm: r.e1rm, previous_best: r.previous_best, weight_kg: set.weight_kg, reps: set.reps };
    }
  }
  return json({ set, record }, 201);
});
