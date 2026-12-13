import { queryOne } from "@/lib/db";
import { route, json, readJson, HttpError } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { num, str, date, idParam } from "@/lib/validate";

export const PUT = route(async (request, { params }) => {
  const user = await requireUser(["client"]);
  const id = idParam((await params).id);
  const b = await readJson(request);
  const row = await queryOne(
    `UPDATE body_weight_logs SET weight_kg = $3, log_date = $4, note = $5
     WHERE id = $1 AND client_id = $2 RETURNING *`,
    [id, user.id, num(b.weight_kg, "Weight", { min: 30, max: 300 }), date(b.log_date, "Date"),
     str(b.note, "Note", { required: false, max: 200 })]
  );
  if (!row) throw new HttpError(404, "Weigh-in not found.");
  return json({ weight: row });
});

export const DELETE = route(async (request, { params }) => {
  const user = await requireUser(["client"]);
  const id = idParam((await params).id);
  const row = await queryOne("DELETE FROM body_weight_logs WHERE id = $1 AND client_id = $2 RETURNING id", [id, user.id]);
  if (!row) throw new HttpError(404, "Weigh-in not found.");
  return json({ ok: true });
});
