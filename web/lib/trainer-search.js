// Converts URL search params of the trainer search page into searchTrainers() filters
const n = (v) => (v === undefined || v === null || v === "" || Number.isNaN(Number(v)) ? null : Number(v));

export function filtersFromParams(sp, defaults = {}) {
  return {
    q: sp.q || null,
    specialtyId: n(sp.specialty),
    cityId: n(sp.city) ?? defaults.cityId ?? null,
    maxKm: n(sp.max_km),
    minRating: n(sp.min_rating),
    maxPrice: n(sp.max_price),
    mode: ["online", "in_person"].includes(sp.mode) ? sp.mode : null,
    sort: sp.sort || "recommended",
    goal: defaults.goal ?? null,
  };
}
