import { requirePageUser } from "@/lib/auth";
import { queryOne } from "@/lib/db";
import { searchTrainers, getCities, getSpecialties } from "@/lib/data";
import { filtersFromParams } from "@/lib/trainer-search";
import { GOALS } from "@/lib/format";
import { Empty, Kicker } from "@/components/ui";
import TrainerCard from "@/components/market/TrainerCard";
import TrainerFilters from "@/components/market/TrainerFilters";

export const metadata = { title: "Find a trainer" };

// "For you" page: trainers ranked by a score that uses the client's goal and city,
// plus the same filters as the public search.
export default async function DiscoverPage({ searchParams }) {
  const user = await requirePageUser(["client"]);
  const sp = await searchParams;
  const profile = await queryOne(
    `SELECT cp.goal, cp.city_id, c.name AS city FROM client_profiles cp
     LEFT JOIN cities c ON c.id = cp.city_id WHERE cp.user_id = $1`,
    [user.id]
  );
  const filters = filtersFromParams(sp, { cityId: profile?.city_id, goal: profile?.goal });
  const [trainers, cities, specialties] = await Promise.all([searchTrainers(filters), getCities(), getSpecialties()]);
  const filtered = Object.keys(sp).length > 0;
  const n = trainers.length;

  return (
    <div className="grid gap-4">
      <div>
        <h1 className="text-[32px] leading-tight tracking-[-0.5px]">Find your coach</h1>
        {!filtered && (
          <p className="mt-1 text-sm text-muted">
            Ranked for your goal ({GOALS[profile?.goal] ?? "-"}){profile?.city ? ` and location (${profile.city})` : ""}
          </p>
        )}
      </div>
      <TrainerFilters action="/client/discover" values={{ ...sp, city: sp.city ?? profile?.city_id }} cities={cities} specialties={specialties}
        expanded={["specialty", "city", "max_km", "min_rating", "max_price", "mode", "sort"].some((k) => sp[k])} />
      <Kicker className="mt-1">
        {filtered ? `${n} ${n === 1 ? "coach" : "coaches"} found` : `${n} ${n === 1 ? "coach" : "coaches"} for you`}
      </Kicker>
      <div className="grid gap-3">
        {n ? trainers.map((t) => <TrainerCard key={t.id} t={t} />) : <Empty>No trainers match these filters.</Empty>}
      </div>
    </div>
  );
}
