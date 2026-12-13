import { query } from "@/lib/db";
import { route, json, readJson } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { resolveClientId } from "@/lib/access";
import { oneOf, date } from "@/lib/validate";

// POST /api/food-logs/copy { meal_type, from_date, to_date }
// Copies all the entries of one meal from a day to another in ONE statement (INSERT ... SELECT).
export const POST = route(async (request) => {
  const user = await requireUser(["client"]);
  const clientId = await resolveClientId(user);
  const b = await readJson(request);
  const meal = oneOf(b.meal_type, "Meal", ["breakfast", "lunch", "dinner", "snack"]);
  const rows = await query(
    `INSERT INTO food_logs (client_id, food_id, grams, quick_name, quick_kcal, quick_protein, quick_carbs, quick_fat,
                            meal_type, log_date)
     SELECT client_id, food_id, grams, quick_name, quick_kcal, quick_protein, quick_carbs, quick_fat, meal_type, $4
     FROM food_logs
     WHERE client_id = $1 AND meal_type = $2 AND log_date = $3
     ORDER BY created_at, id
     RETURNING id`,
    [clientId, meal, date(b.from_date, "From date"), date(b.to_date, "To date")]
  );
  return json({ copied: rows.length }, 201);
});
