import { requirePageUser } from "@/lib/auth";
import { getActiveSubscription } from "@/lib/access";
import { getWeights, getCheckinStatus, getCheckins, getPersonalRecords } from "@/lib/data";
import { fmtDate, round, daysBetween } from "@/lib/format";
import { Card, Locked, Badge, Empty, Kicker } from "@/components/ui";
import { Icon } from "@/components/icons";
import { LineChart } from "@/components/charts";
import WeightQuickAdd from "@/components/client/WeightQuickAdd";
import WeightRow from "@/components/client/WeightRow";
import CheckinUpload from "@/components/client/CheckinUpload";
import PhotoGallery from "@/components/PhotoGallery";
import ExportButtons from "@/components/ExportButtons";
import RecordsTable from "@/components/RecordsTable";

export const metadata = { title: "Progress" };

export default async function ProgressPage() {
  const user = await requirePageUser(["client"]);
  const sub = await getActiveSubscription(user.id);
  if (!sub) return <Locked />;

  const [weights, checkin, checkins, records] = await Promise.all([
    getWeights(user.id, 120),
    getCheckinStatus(user.id),
    getCheckins(user.id),
    getPersonalRecords(user.id),
  ]);
  const first = weights[0];
  const last = weights.at(-1);
  const change = first && last ? round(last.weight_kg - first.weight_kg, 1) : null;
  const weeks = first && last ? Math.max(1, Math.round(daysBetween(first.log_date, last.log_date) / 7)) : null;

  return (
    <div className="grid gap-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-[32px] leading-tight tracking-[-0.5px]">Progress</h1>
        <a href="#weight-form" className="btn-secondary btn-sm rounded-full"><Icon name="plus" size={16} />Weight</a>
      </div>

      {/* Weight */}
      <section className="card card-main grid gap-3" aria-labelledby="weight-title">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="weight-title" className="font-sans text-[13px] font-semibold text-muted">
              Weight{weeks ? ` · ${weeks} ${weeks === 1 ? "week" : "weeks"}` : ""}
            </h2>
            <p className="font-display text-[34px] leading-tight tabular-nums">
              {last ? last.weight_kg : "-"}<span className="font-sans text-[15px] text-muted"> kg</span>
            </p>
          </div>
          {change !== null && <Badge tone={change <= 0 ? "green" : "mauve"} className="text-[13px]">{change > 0 ? "+" : change < 0 ? "−" : ""}{Math.abs(change)} kg</Badge>}
        </div>
        <LineChart points={weights.map((w) => ({ x: w.log_date, y: w.weight_kg }))} unit=" kg" title="Weight" />
        <div id="weight-form" className="scroll-mt-6 border-t border-divider pt-3">
          <WeightQuickAdd defaultWeight={last?.weight_kg} withDate />
        </div>
        {weights.length > 0 && (
          <details className="group">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1 text-sm font-bold text-link">
              All weigh-ins ({weights.length})
              <Icon name="chevronDown" size={16} className="transition group-open:rotate-180" />
            </summary>
            <ul className="divide-y divide-divider">
              {[...weights].reverse().map((w) => <WeightRow key={w.id} w={w} />)}
            </ul>
          </details>
        )}
      </section>

      {/* Check-ins */}
      <Card title="Check-ins" action={checkin && (
        <span className={`text-[13px] font-semibold ${checkin.state === "overdue" ? "text-alert-dark" : "text-muted"}`}>
          {checkin.state === "overdue" ? "Overdue" : "Next"} {fmtDate(checkin.next_due)}
        </span>
      )}>
        <p className="mb-3 text-sm text-muted">
          {checkin
            ? <>{checkin.trainer_name} asks for photos every <b className="text-text">{checkin.every_n_days} days</b>.</>
            : "Take photos regularly to see your progress."}
        </p>
        <CheckinUpload hasTrainer={Boolean(sub.trainer_id)} />
        <div className="mt-4">
          {checkins.length ? <PhotoGallery checkins={checkins} canDelete /> : <Empty>No check-ins yet.</Empty>}
        </div>
      </Card>

      {/* Records */}
      <section aria-labelledby="records" className="grid gap-2.5">
        <Kicker><span id="records">Personal records</span></Kicker>
        <div className="card py-2">
          <RecordsTable records={records} />
        </div>
      </section>

      <section className="card flex flex-wrap items-center justify-between gap-3" aria-labelledby="report">
        <div>
          <h2 id="report" className="font-sans text-[15px] font-bold">12-week report</h2>
          <p className="text-[13px] text-muted">Weight, calories and workouts</p>
        </div>
        <ExportButtons report="client-progress" />
      </section>
    </div>
  );
}
