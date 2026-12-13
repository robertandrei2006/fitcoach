import { queryOne } from "@/lib/db";
import { route, json, readJson } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { searchFoods } from "@/lib/data";
import { str, num } from "@/lib/validate";

// GET /api/foods?q=chick  -> shared food list search
export const GET = route(async (request) => {
  await requireUser();
  const q = new URL(request.url).searchParams.get("q") ?? "";
  return json({ foods: await searchFoods(q) });
});

// POST /api/foods -> any logged-in user can add a food to the shared list
export const POST = route(async (request) => {
  const user = await requireUser();
  const b = await readJson(request);
  const food = await queryOne(
    `INSERT INTO foods (name, brand, kcal_100g, protein_100g, carbs_100g, fat_100g, serving_g, created_by, is_verified)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING *`,
    [
      str(b.name, "Name", { max: 100 }),
      str(b.brand, "Brand", { required: false, max: 60 }),
      num(b.kcal_100g, "Calories", { min: 0, max: 900 }),
      num(b.protein_100g, "Protein", { min: 0, max: 100 }),
      num(b.carbs_100g, "Carbs", { min: 0, max: 100 }),
      num(b.fat_100g, "Fat", { min: 0, max: 100 }),
      num(b.serving_g || 100, "Serving", { min: 1, max: 5000 }),
      user.id,
      user.role === "admin", // foods added by the admin are verified directly
    ]
  );
  return json({ food }, 201);
});
