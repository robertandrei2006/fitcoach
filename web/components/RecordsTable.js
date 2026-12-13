import { fmtDate } from "@/lib/format";

// Personal records per exercise (from getPersonalRecords, window functions), as a list:
// exercise, best set and date on the left, estimated 1RM in Fraunces on the right.
export default function RecordsTable({ records, limit = 8 }) {
  if (!records.length) return <p className="py-2 text-sm text-muted">Log some sets to see your records.</p>;
  return (
    <ul className="divide-y divide-divider">
      {records.slice(0, limit).map((r) => (
        <li key={r.exercise_id} className="flex items-center justify-between gap-3 py-3">
          <span className="min-w-0">
            <span className="block text-[15px] font-bold wrap-anywhere">{r.name}</span>
            <span className="block text-xs text-muted tabular-nums">
              {r.best_weight} kg × {r.best_reps} · {fmtDate(r.best_date, { day: "numeric", month: "short" })}
              {r.progress_pct > 0 && <span className="font-semibold text-sage"> · +{r.progress_pct}%</span>}
            </span>
          </span>
          <span className="shrink-0 text-right">
            <span className="font-display text-[22px] tabular-nums">{r.best_e1rm}</span>
            <span className="ml-1 text-[11px] font-semibold text-muted">kg 1RM</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
