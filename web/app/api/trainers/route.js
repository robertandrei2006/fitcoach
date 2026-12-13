import { route, json } from "@/lib/http";
import { searchTrainers } from "@/lib/data";

const n = (v) => (v === null || v === "" ? null : Number(v));

// GET /api/trainers?q=&specialty=&city=&max_km=&min_rating=&max_price=&mode=&sort=
// Public: anyone can browse trainers.
export const GET = route(async (request) => {
  const sp = new URL(request.url).searchParams;
  const trainers = await searchTrainers({
    q: sp.get("q") || null,
    specialtyId: n(sp.get("specialty")),
    cityId: n(sp.get("city")),
    maxKm: n(sp.get("max_km")),
    minRating: n(sp.get("min_rating")),
    maxPrice: n(sp.get("max_price")),
    mode: ["online", "in_person"].includes(sp.get("mode")) ? sp.get("mode") : null,
    sort: sp.get("sort") || "recommended",
    goal: sp.get("goal") || null,
  });
  return json({ trainers });
});
