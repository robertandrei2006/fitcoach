import { queryOne, query } from "@/lib/db";
import { route, json, readJson, HttpError } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { str, num, bool, idParam } from "@/lib/validate";

// Admin: can edit / delete any food. Author: can edit / delete his own
// food while it is not verified yet.
async function loadEditable(user, id) {
  const food = await queryOne("SELECT * FROM foods WHERE id = $1", [id]);
  if (!food) throw new HttpError(404, "Food not found.");
  const isAuthor = food.created_by === user.id && !food.is_verified;
  if (user.role !== "admin" && !isAuthor) throw new HttpError(403, "Only the admin can change this food.");
  return food;
}

export const PUT = route(async (request, { params }) => {
  const user = await requireUser();
  const id = idParam((await params).id);
  const food = await loadEditable(user, id);
  const b = await readJson(request);
  const isAdmin = user.role === "admin";

  const updated = await queryOne(
    `UPDATE foods SET name = $2, brand = $3, kcal_100g = $4, protein_100g = $5, carbs_100g = $6,
                      fat_100g = $7, serving_g = $8, is_verified = $9, is_active = $10
     WHERE id = $1 RETURNING *`,
    [
      id,
      str(b.name ?? food.name, "Name", { max: 100 }),
      str(b.brand ?? food.brand, "Brand", { required: false, max: 60 }),
      num(b.kcal_100g ?? food.kcal_100g, "Calories", { min: 0, max: 900 }),
      num(b.protein_100g ?? food.protein_100g, "Protein", { min: 0 }),
      num(b.carbs_100g ?? food.carbs_100g, "Carbs", { min: 0 }),
      num(b.fat_100g ?? food.fat_100g, "Fat", { min: 0 }),
      num(b.serving_g ?? food.serving_g, "Serving", { min: 1 }),
      isAdmin && b.is_verified !== undefined ? bool(b.is_verified) : food.is_verified,
      isAdmin && b.is_active !== undefined ? bool(b.is_active) : food.is_active,
    ]
  );
  return json({ food: updated });
});

// A food used in diaries cannot be deleted (FOREIGN KEY ... ON DELETE RESTRICT);
// the API then answers 409 and the admin can hide it (is_active = false).
export const DELETE = route(async (request, { params }) => {
  const user = await requireUser();
  const id = idParam((await params).id);
  await loadEditable(user, id);
  await query("DELETE FROM foods WHERE id = $1", [id]);
  return json({ ok: true });
});
