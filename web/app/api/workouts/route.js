import { transaction } from "@/lib/db";
import { route, json, readJson } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { resolveClientId } from "@/lib/access";
import { listWorkouts } from "@/lib/data";
import { parseWorkout, saveExercises } from "@/lib/workouts";

// GET /api/workouts[?client_id=..] -> workouts of a client
export const GET = route(async (request) => {
  const user = await requireUser();
  const clientId = await resolveClientId(user, new URL(request.url).searchParams.get("client_id"));
  return json({ workouts: await listWorkouts(clientId) });
});

// POST /api/workouts
//  - trainer: creates a workout for one of his clients (body.client_id)
//  - client:  creates his own workout (trainer_id stays NULL)
export const POST = route(async (request) => {
  const user = await requireUser(["trainer", "client"]);
  const b = await readJson(request);
  const clientId = await resolveClientId(user, b.client_id);
  const w = parseWorkout(b);

  const id = await transaction(async (db) => {
    const { rows } = await db.query(
      `INSERT INTO workouts (client_id, trainer_id, name, scheduled_date, notes)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [clientId, user.role === "trainer" ? user.id : null, w.name, w.scheduled_date, w.notes]
    );
    await saveExercises(db, rows[0].id, w.exercises);
    return rows[0].id;
  });
  return json({ id }, 201);
});
