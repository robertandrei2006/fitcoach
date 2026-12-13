import { queryOne } from "@/lib/db";
import { route, json, HttpError } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { idParam } from "@/lib/validate";

// The author or the admin (moderation) can delete a review
export const DELETE = route(async (request, { params }) => {
  const user = await requireUser(["client", "admin"]);
  const id = idParam((await params).id);
  const row = await queryOne(
    "DELETE FROM reviews WHERE id = $1 AND ($2::int IS NULL OR client_id = $2) RETURNING id",
    [id, user.role === "admin" ? null : user.id]
  );
  if (!row) throw new HttpError(404, "Review not found.");
  return json({ ok: true });
});
