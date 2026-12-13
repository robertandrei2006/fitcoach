import { queryOne, query } from "@/lib/db";
import { route, json, HttpError } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { resolveClientId } from "@/lib/access";
import { idParam } from "@/lib/validate";

export const DELETE = route(async (request, { params }) => {
  const user = await requireUser(["trainer", "client", "admin"]);
  const id = idParam((await params).id);
  const goal = await queryOne("SELECT client_id, set_by FROM nutrition_goals WHERE id = $1", [id]);
  if (!goal) throw new HttpError(404, "Goal not found.");
  await resolveClientId(user, goal.client_id); // access check
  if (user.role === "client" && goal.set_by !== user.id) throw new HttpError(403, "This goal was set by your trainer.");
  await query("DELETE FROM nutrition_goals WHERE id = $1", [id]);
  return json({ ok: true });
});
