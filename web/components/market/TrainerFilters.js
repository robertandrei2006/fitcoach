import { Icon } from "@/components/icons";

// Plain GET form: the filters end up in the URL (?city=..&max_km=..), so the
// page is rendered on the server with the results and the link can be shared.
// Search field on top (like the mockup); the other filters and the sorting below it.
// expanded: show the extra filters open (default: when one of them is set in the URL)
export default function TrainerFilters({ action, values, cities, specialties, expanded }) {
  const v = values;
  return (
    <form action={action} className="grid gap-3">
      <div className="flex h-[50px] items-center gap-2.5 rounded-2xl border border-border bg-surface px-4 focus-within:border-mauve">
        <Icon name="search" size={19} className="text-muted" />
        <input name="q" defaultValue={v.q ?? ""} placeholder="Name, goal or specialty" aria-label="Name, goal or specialty"
          className="h-11 min-w-0 flex-1 bg-transparent text-base text-text outline-none sm:text-sm" />
      </div>
      <details className="group" open={expanded ?? ["specialty", "city", "max_km", "min_rating", "max_price", "mode", "sort"].some((k) => v[k])}>
        <summary className="chip w-fit cursor-pointer list-none">
          <Icon name="filter" size={16} /> Filters and sorting
          <Icon name="chevronDown" size={14} className="transition group-open:rotate-180" />
        </summary>
        <div className="card mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <select name="specialty" defaultValue={v.specialty ?? ""} className="input col-span-2" aria-label="Specialty">
            <option value="">Any specialty</option>
            {specialties.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <select name="city" defaultValue={v.city ?? ""} className="input" aria-label="Distance from">
            <option value="">Distance from…</option>
            {cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select name="max_km" defaultValue={v.max_km ?? ""} className="input" aria-label="Maximum distance">
            <option value="">Any distance</option>
            {[10, 25, 50, 100, 250].map((k) => <option key={k} value={k}>within {k} km</option>)}
          </select>
          <select name="min_rating" defaultValue={v.min_rating ?? ""} className="input" aria-label="Minimum rating">
            <option value="">Any rating</option>
            {[3, 4, 4.5].map((r) => <option key={r} value={r}>{r}+ stars</option>)}
          </select>
          <input name="max_price" type="number" min="0" defaultValue={v.max_price ?? ""} placeholder="Max price RON" aria-label="Maximum price (RON)" className="input" />
          <select name="mode" defaultValue={v.mode ?? ""} className="input" aria-label="Training mode">
            <option value="">Online or in person</option>
            <option value="online">Online</option>
            <option value="in_person">In person</option>
          </select>
          <select name="sort" defaultValue={v.sort ?? "recommended"} className="input" aria-label="Sort by">
            <option value="recommended">Recommended</option>
            <option value="rating">Best rated</option>
            <option value="price_asc">Price: low to high</option>
            <option value="price_desc">Price: high to low</option>
            <option value="distance">Closest</option>
            <option value="experience">Most experienced</option>
          </select>
        </div>
      </details>
      <div className="flex gap-2">
        <button className="btn-dark flex-1">Search</button>
        <a href={action} className="btn-secondary">Reset</a>
      </div>
    </form>
  );
}
