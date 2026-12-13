import { queryOne } from "@/lib/db";
import { route, json, readJson, HttpError } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { num, str, oneOf, idParam } from "@/lib/validate";

const MEALS = ["breakfast", "lunch", "dinner", "snack"];

// Only the owner can change his diary entries (WHERE client_id = user.id).
// Food entry: grams + meal. Quick add: name, calories, macros + meal.
export const PUT = route(async (request, { params }) => {
  const user = await requireUser(["client"]);
  const id = idParam((await params).id);
  const b = await readJson(request);
  const current = await queryOne("SELECT food_id FROM food_logs WHERE id = $1 AND client_id = $2", [id, user.id]);
  if (!current) throw new HttpError(404, "Entry not found.");
  const meal = oneOf(b.meal_type, "Meal", MEALS);

  const entry = current.food_id
    ? await queryOne(
        "UPDATE food_logs SET grams = $2, meal_type = $3 WHERE id = $1 RETURNING *",
        [id, num(b.grams, "Grams", { min: 0.1, max: 5000 }), meal]
      )
    : await queryOne(
        `UPDATE food_logs SET quick_name = $2, quick_kcal = $3, quick_protein = $4, quick_carbs = $5,
                              quick_fat = $6, meal_type = $7
         WHERE id = $1 RETURNING *`,
        [id, str(b.quick_name, "Name", { required: false, max: 60 }), num(b.quick_kcal, "Calories", { min: 0, max: 10000 }),
         num(b.quick_protein, "Protein", { required: false, min: 0 }), num(b.quick_carbs, "Carbs", { required: false, min: 0 }),
         num(b.quick_fat, "Fat", { required: false, min: 0 }), meal]
      );
  return json({ entry });
});

export const DELETE = route(async (request, { params }) => {
  const user = await requireUser(["client"]);
  const id = idParam((await params).id);
  const entry = await queryOne("DELETE FROM food_logs WHERE id = $1 AND client_id = $2 RETURNING id", [id, user.id]);
  if (!entry) throw new HttpError(404, "Entry not found.");
  return json({ ok: true });
});
