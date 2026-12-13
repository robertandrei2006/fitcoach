import { queryOne } from "@/lib/db";
import { route, json, HttpError } from "@/lib/http";
import { requireUser } from "@/lib/auth";

// Cancels the active subscription of the logged-in client
export const DELETE = route(async () => {
  const user = await requireUser(["client"]);
  const row = await queryOne(
    `UPDATE subscriptions SET status = 'cancelled', cancelled_at = now()
     WHERE client_id = $1 AND status = 'active' RETURNING id`,
    [user.id]
  );
  if (!row) throw new HttpError(404, "You have no active subscription.");
  return json({ ok: true });
});
