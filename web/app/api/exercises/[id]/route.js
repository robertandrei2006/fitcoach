import { queryOne, query } from "@/lib/db";
import { route, json, readJson, HttpError } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { str, oneOf, idParam } from "@/lib/validate";
import { MUSCLE_GROUPS } from "@/lib/format";

async function loadOwn(user, id) {
  const ex = await queryOne("SELECT * FROM exercises WHERE id = $1", [id]);
  if (!ex) throw new HttpError(404, "Exercise not found.");
  if (user.role !== "admin" && ex.created_by !== user.id) throw new HttpError(403, "You can only change exercises you created.");
  return ex;
}

export const PUT = route(async (request, { params }) => {
  const user = await requireUser(["trainer", "admin"]);
  const id = idParam((await params).id);
  const ex = await loadOwn(user, id);
  const b = await readJson(request);
  const updated = await queryOne(
    `UPDATE exercises SET name = $2, muscle_group = $3, equipment = $4 WHERE id = $1 RETURNING *`,
    [id, str(b.name ?? ex.name, "Name", { max: 100 }), oneOf(b.muscle_group ?? ex.muscle_group, "Muscle group", MUSCLE_GROUPS),
     str(b.equipment ?? ex.equipment, "Equipment", { max: 30 })]
  );
  return json({ exercise: updated });
});

// Exercises used in workouts cannot be deleted (ON DELETE RESTRICT -> 409)
export const DELETE = route(async (request, { params }) => {
  const user = await requireUser(["trainer", "admin"]);
  const id = idParam((await params).id);
  await loadOwn(user, id);
  await query("DELETE FROM exercises WHERE id = $1", [id]);
  return json({ ok: true });
});
