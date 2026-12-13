import { queryOne } from "@/lib/db";
import { route, json, readJson, HttpError } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { resolveClientId, getActiveSubscription } from "@/lib/access";
import { int, date, today } from "@/lib/validate";

// Set a calorie / macro goal starting from a date.
//  - the trainer sets it for his clients
//  - a client sets it himself only on the TOOLS_ONLY plan
export const POST = route(async (request) => {
  const user = await requireUser(["trainer", "client", "admin"]);
  const b = await readJson(request);
  const clientId = await resolveClientId(user, b.client_id);
  if (user.role === "client") {
    const sub = await getActiveSubscription(clientId);
    if (sub?.type !== "TOOLS_ONLY") throw new HttpError(403, "Your goals are set by your trainer.");
  }

  const kcal = int(b.kcal, "Calories", { min: 800, max: 6000 });
  const protein = int(b.protein_g, "Protein", { min: 0, max: 500 });
  const carbs = int(b.carbs_g, "Carbs", { min: 0, max: 900 });
  const fat = int(b.fat_g, "Fat", { min: 0, max: 400 });

  // Same start date -> the goal is replaced (UNIQUE (client_id, valid_from))
  const goal = await queryOne(
    `INSERT INTO nutrition_goals (client_id, set_by, kcal, protein_g, carbs_g, fat_g, valid_from)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (client_id, valid_from) DO UPDATE
        SET kcal = EXCLUDED.kcal, protein_g = EXCLUDED.protein_g, carbs_g = EXCLUDED.carbs_g,
            fat_g = EXCLUDED.fat_g, set_by = EXCLUDED.set_by
     RETURNING *`,
    [clientId, user.id, kcal, protein, carbs, fat, date(b.valid_from || today(), "Valid from")]
  );
  return json({ goal }, 201);
});
