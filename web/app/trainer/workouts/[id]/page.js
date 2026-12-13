import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePageUser } from "@/lib/auth";
import { trainerHasClient } from "@/lib/access";
import { getWorkoutDetail } from "@/lib/data";
import { fmtDate } from "@/lib/format";
import { Badge, BackButton, ActionBar, STATUS_TONE } from "@/components/ui";
import { Icon } from "@/components/icons";
import { ActionButton } from "@/components/api";
import DuplicateWorkout from "@/components/trainer/DuplicateWorkout";

export const metadata = { title: "Workout" };

// Read-only view of a client's workout with what he logged, plus actions.
export default async function TrainerWorkoutPage({ params }) {
  const user = await requirePageUser(["trainer"]);
  const id = Number((await params).id);
  const detail = Number.isInteger(id) ? await getWorkoutDetail(id) : null;
  if (!detail || !(await trainerHasClient(user.id, detail.workout.client_id))) notFound();
  const { workout: w, exercises } = detail;
  const canEdit = w.trainer_id !== null;
  const logged = exercises.reduce((s, e) => s + e.sets.length, 0);
  const target = exercises.reduce((s, e) => s + e.target_sets, 0);

  return (
    <div className="mx-auto grid max-w-3xl gap-5">
      <div className="grid gap-4">
        <BackButton href={`/trainer/clients/${w.client_id}?tab=workouts`} label={`Back to ${w.client_name}`} />
        <nav aria-label="Breadcrumb" className="hidden text-[13px] md:block">
          <Link href="/trainer" className="link inline-flex min-h-11 items-center">Clients</Link>
          <span className="text-muted"> / </span>
          <Link href={`/trainer/clients/${w.client_id}?tab=workouts`} className="link inline-flex min-h-11 items-center">{w.client_name}</Link>
          <span className="text-muted"> / </span><span aria-current="page" className="font-semibold">{w.name}</span>
        </nav>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="kicker mb-1">{fmtDate(w.scheduled_date, { weekday: "long", day: "numeric", month: "long" })}</p>
            <h1 className="text-[32px] leading-tight tracking-[-0.5px]">{w.name}</h1>
            <p className="text-sm text-muted">
              {w.trainer_name ? `Planned by ${w.trainer_name}` : "Self-made by the client"} · {logged}/{target} sets logged
            </p>
          </div>
          <Badge tone={STATUS_TONE[w.status]}>{w.status}</Badge>
        </div>
        {w.notes && (
          <p className="flex gap-2.5 rounded-2xl bg-surface-sunk p-3.5 text-sm text-text-body">
            <Icon name="chat" size={18} className="mt-0.5 shrink-0 text-muted" />{w.notes}
          </p>
        )}
        {canEdit && (
          <div className="flex flex-wrap items-start gap-2">
            <Link href={`/trainer/workouts/${w.id}/edit`} className="btn-primary hidden md:inline-flex"><Icon name="edit" size={16} />Edit</Link>
            <DuplicateWorkout workoutId={w.id} />
            <ActionButton url={`/api/workouts/${w.id}`} method="DELETE" className="btn-secondary text-alert-dark"
              confirm="Delete this workout and the logged sets?" redirectTo={`/trainer/clients/${w.client_id}`}>Delete</ActionButton>
          </div>
        )}
      </div>

      {exercises.map((e) => (
        <section key={e.id} className="card card-main" aria-labelledby={`ex-${e.id}`}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id={`ex-${e.id}`} className="text-[22px]"><span className="text-muted">{e.position}.</span> {e.name}</h2>
            <span className="text-[13px] font-semibold text-muted">
              target {e.target_sets} × {e.target_reps}{e.target_weight_kg ? ` @ ${e.target_weight_kg} kg` : ""}
            </span>
          </div>
          {e.sets.length ? (
            <table className="table mt-2">
              <thead><tr><th>Set</th><th>Reps</th><th>kg</th><th className="text-right">Volume</th></tr></thead>
              <tbody>
                {e.sets.map((s) => (
                  <tr key={s.id}><td className="text-muted">{s.set_number}</td><td className="font-semibold">{s.reps}</td><td className="font-semibold">{s.weight_kg}</td>
                    <td className="text-right text-muted">{Math.round(s.reps * s.weight_kg)} kg</td></tr>
                ))}
              </tbody>
            </table>
          ) : <p className="mt-2 text-sm text-muted">No sets logged.</p>}
          {e.notes && <p className="mt-3 flex gap-2 text-[13px] text-muted"><Icon name="chat" size={15} className="mt-0.5 shrink-0" />{e.notes}</p>}
        </section>
      ))}
      {canEdit && (
        <ActionBar label="Workout actions">
          <Link href={`/trainer/workouts/${w.id}/edit`} className="btn-primary btn-lg"><Icon name="edit" size={16} />Edit workout</Link>
        </ActionBar>
      )}
    </div>
  );
}
