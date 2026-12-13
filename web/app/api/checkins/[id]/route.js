import { transaction } from "@/lib/db";
import { route, json, HttpError } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { deleteStored } from "@/lib/files";
import { idParam } from "@/lib/validate";

// The client deletes his own check-in (photos and chat message go with it:
// ON DELETE CASCADE); the admin can delete any check-in.
export const DELETE = route(async (request, { params }) => {
  const user = await requireUser(["client", "admin"]);
  const id = idParam((await params).id);
  const paths = await transaction(async (db) => {
    const { rows } = await db.query(
      "SELECT 1 FROM checkins WHERE id = $1 AND ($2::int IS NULL OR client_id = $2) FOR UPDATE",
      [id, user.role === "admin" ? null : user.id]
    );
    if (!rows[0]) throw new HttpError(404, "Check-in not found.");
    const photos = await db.query("SELECT file_path FROM checkin_photos WHERE checkin_id = $1", [id]);
    await db.query("DELETE FROM checkins WHERE id = $1", [id]);
    return photos.rows.map((p) => p.file_path);
  });
  for (const p of paths) await deleteStored(p);
  return json({ ok: true });
});
