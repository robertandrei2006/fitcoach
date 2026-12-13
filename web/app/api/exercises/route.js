import { queryOne } from "@/lib/db";
import { route, json, readJson } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { listExercises } from "@/lib/data";
import { str, oneOf } from "@/lib/validate";
import { MUSCLE_GROUPS } from "@/lib/format";

export const GET = route(async () => {
  await requireUser();
  return json({ exercises: await listExercises() });
});

// Trainers (and the admin) add exercises to the shared library
export const POST = route(async (request) => {
  const user = await requireUser(["trainer", "admin"]);
  const b = await readJson(request);
  const exercise = await queryOne(
    `INSERT INTO exercises (name, muscle_group, equipment, created_by) VALUES ($1, $2, $3, $4) RETURNING *`,
    [str(b.name, "Name", { max: 100 }), oneOf(b.muscle_group, "Muscle group", MUSCLE_GROUPS),
     str(b.equipment || "bodyweight", "Equipment", { max: 30 }), user.id]
  );
  return json({ exercise }, 201);
});
