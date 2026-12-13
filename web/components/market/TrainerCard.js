import Link from "next/link";
import { Avatar, Stars } from "@/components/ui";

// 180.00 -> "180", 179.5 -> "179.50"
export const price = (v) => (Number(v) % 1 ? Number(v).toFixed(2) : String(Number(v)));

export default function TrainerCard({ t }) {
  const where = [t.city, t.distance !== null && t.distance !== undefined ? `${Math.round(t.distance)} km` : null, t.offers_online && !t.offers_in_person ? "Online" : null]
    .filter(Boolean).join(" · ");
  return (
    <Link href={`/trainers/${t.id}`} className="card card-main block rounded-[22px] p-4 transition hover:-translate-y-px">
      <div className="flex gap-3.5">
        <Avatar name={t.full_name} size={56} shape="tile" />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <p className="min-w-0 text-base font-bold wrap-anywhere">{t.full_name}</p>
            <p className="shrink-0 text-sm font-bold tabular-nums">{price(t.price_monthly)}<span className="text-[11px] font-semibold text-muted"> RON/mo</span></p>
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-muted">
            <Stars value={t.rating_avg} count={t.rating_count} compact />
            {where && <span>· {where}</span>}
          </div>
          {t.headline && <p className="mt-1 text-[13px] text-text-body wrap-anywhere">{t.headline}</p>}
          <div className="mt-2 flex flex-wrap gap-1.5">
            {t.specialties?.map((s) => <span key={s} className="badge bg-surface-sunk text-mauve-dark">{s}</span>)}
            {t.offers_online && t.offers_in_person && <span className="badge bg-surface-sunk text-muted">Online + in person</span>}
            <span className="badge bg-surface-sunk text-muted">{t.years_experience} yrs · {t.active_clients} clients</span>
          </div>
        </div>
      </div>
      {t.transformation_id && (
        <div className="mt-3 grid grid-cols-2 gap-1.5">
          <img src={`/api/files/transformations/${t.transformation_id}/before`} alt="Client before" loading="lazy" width={400} height={300} className="aspect-[4/3] w-full rounded-2xl bg-track object-cover object-top" />
          <img src={`/api/files/transformations/${t.transformation_id}/after`} alt="Client after" loading="lazy" width={400} height={300} className="aspect-[4/3] w-full rounded-2xl bg-track object-cover object-top" />
        </div>
      )}
    </Link>
  );
}
