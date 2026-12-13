import { queryOne } from "@/lib/db";
import { route, json, readJson } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { resolveClientId } from "@/lib/access";
import { getDiary, sumEntries } from "@/lib/data";
import { num, int, str, oneOf, date, today } from "@/lib/validate";

const MEALS = ["breakfast", "lunch", "dinner", "snack"];

// GET /api/food-logs?date=2026-11-17[&client_id=..] -> diary of one day
export const GET = route(async (request) => {
  const user = await requireUser();
  const sp = new URL(request.url).searchParams;
  const clientId = await resolveClientId(user, sp.get("client_id"));
  const day = date(sp.get("date") || today(), "Date");
  const entries = await getDiary(clientId, day);
  return json({ date: day, entries, totals: sumEntries(entries) });
});

// POST /api/food-logs -> only the client himself logs food. Two kinds:
//   { food_id, grams, meal_type, log_date }                       food entry
//   { quick_kcal, quick_name?, quick_protein?, ..., meal_type }    quick add (no food needed)
export const POST = route(async (request) => {
  const user = await requireUser(["client"]);
  const clientId = await resolveClientId(user);
  const b = await readJson(request);
  const meal = oneOf(b.meal_type, "Meal", MEALS);
  const day = date(b.log_date || today(), "Date");

  if (b.food_id === undefined || b.food_id === null || b.food_id === "") {
    const entry = await queryOne(
      `INSERT INTO food_logs (client_id, quick_name, quick_kcal, quick_protein, quick_carbs, quick_fat, meal_type, log_date)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
      [
        clientId,
        str(b.quick_name, "Name", { required: false, max: 60 }),
        num(b.quick_kcal, "Calories", { min: 0, max: 10000 }),
        num(b.quick_protein, "Protein", { required: false, min: 0, max: 1000 }),
        num(b.quick_carbs, "Carbs", { required: false, min: 0, max: 1000 }),
        num(b.quick_fat, "Fat", { required: false, min: 0, max: 1000 }),
        meal,
        day,
      ]
    );
    return json({ entry }, 201);
  }

  const entry = await queryOne(
    `INSERT INTO food_logs (client_id, food_id, grams, meal_type, log_date)
     SELECT $1, f.id, $3, $4, $5 FROM foods f WHERE f.id = $2 AND f.is_active
     RETURNING *`,
    [clientId, int(b.food_id, "Food"), num(b.grams, "Grams", { min: 0.1, max: 5000 }), meal, day]
  );
  if (!entry) return json({ error: "Food not found." }, 404);
  return json({ entry }, 201);
});
