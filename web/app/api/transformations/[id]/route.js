import { queryOne } from "@/lib/db";
import { route, json, readJson, HttpError } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { deleteStored } from "@/lib/files";
import { str, int, idParam } from "@/lib/validate";

export const PUT = route(async (request, { params }) => {
  const user = await requireUser(["trainer"]);
  const id = idParam((await params).id);
  const b = await readJson(request);
  const row = await queryOne(
    `UPDATE transformations SET title = $3, description = $4, duration_weeks = $5
     WHERE id = $1 AND trainer_id = $2 RETURNING id`,
    [id, user.id, str(b.title, "Title", { max: 100 }), str(b.description, "Description", { required: false, max: 1000 }),
     int(b.duration_weeks, "Duration", { required: false, min: 1, max: 260 })]
  );
  if (!row) throw new HttpError(404, "Transformation not found.");
  return json({ ok: true });
});

export const DELETE = route(async (request, { params }) => {
  const user = await requireUser(["trainer", "admin"]);
  const id = idParam((await params).id);
  const row = await queryOne(
    `DELETE FROM transformations WHERE id = $1 AND ($2::int IS NULL OR trainer_id = $2)
     RETURNING before_photo_path, after_photo_path`,
    [id, user.role === "admin" ? null : user.id]
  );
  if (!row) throw new HttpError(404, "Transformation not found.");
  await deleteStored(row.before_photo_path);
  await deleteStored(row.after_photo_path);
  return json({ ok: true });
});
