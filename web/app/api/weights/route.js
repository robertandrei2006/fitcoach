import { queryOne } from "@/lib/db";
import { route, json, readJson } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { resolveClientId } from "@/lib/access";
import { getWeights } from "@/lib/data";
import { num, str, date, today } from "@/lib/validate";

export const GET = route(async (request) => {
  const user = await requireUser();
  const clientId = await resolveClientId(user, new URL(request.url).searchParams.get("client_id"));
  return json({ weights: await getWeights(clientId, 365) });
});

// One weigh-in per day: a second one on the same day replaces the first
// (INSERT ... ON CONFLICT on the UNIQUE (client_id, log_date) constraint).
export const POST = route(async (request) => {
  const user = await requireUser(["client"]);
  const clientId = await resolveClientId(user);
  const b = await readJson(request);
  const row = await queryOne(
    `INSERT INTO body_weight_logs (client_id, weight_kg, log_date, note)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (client_id, log_date) DO UPDATE SET weight_kg = EXCLUDED.weight_kg, note = EXCLUDED.note
     RETURNING *`,
    [clientId, num(b.weight_kg, "Weight", { min: 30, max: 300 }), date(b.log_date || today(), "Date"),
     str(b.note, "Note", { required: false, max: 200 })]
  );
  return json({ weight: row }, 201);
});
