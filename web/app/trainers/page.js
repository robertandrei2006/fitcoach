import { searchTrainers, getCities, getSpecialties } from "@/lib/data";
import { filtersFromParams } from "@/lib/trainer-search";
import { Empty, Kicker } from "@/components/ui";
import TrainerCard from "@/components/market/TrainerCard";
import TrainerFilters from "@/components/market/TrainerFilters";

export const metadata = { title: "Trainers" };

export default async function TrainersPage({ searchParams }) {
  const sp = await searchParams;
  const [trainers, cities, specialties] = await Promise.all([
    searchTrainers(filtersFromParams(sp)),
    getCities(),
    getSpecialties(),
  ]);
  const n = trainers.length;
  return (
    <div className="grid gap-4">
      <h1 className="text-[32px] leading-tight tracking-[-0.5px] lg:text-[40px]">Find your coach</h1>
      <TrainerFilters action="/trainers" values={sp} cities={cities} specialties={specialties} />
      <Kicker className="mt-1">{n} {n === 1 ? "coach" : "coaches"}</Kicker>
      <div className="grid gap-3 md:grid-cols-2">
        {n ? trainers.map((t) => <TrainerCard key={t.id} t={t} />) : <Empty>No trainers match these filters.</Empty>}
      </div>
    </div>
  );
}
