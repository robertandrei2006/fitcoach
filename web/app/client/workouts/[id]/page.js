import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePageUser } from "@/lib/auth";
import { getActiveSubscription } from "@/lib/access";
import { getWorkoutDetail } from "@/lib/data";
import { fmtDate } from "@/lib/format";
import { Badge, Locked, STATUS_TONE } from "@/components/ui";
import { Icon } from "@/components/icons";
import WorkoutLogger from "@/components/client/WorkoutLogger";
import { ActionButton } from "@/components/api";

export const metadata = { title: "Workout" };

// Detail screen: the tab bar is hidden (client layout), a round back button and a bottom bar instead
export default async function WorkoutPage({ params }) {
  const user = await requirePageUser(["client"]);
  if (!(await getActiveSubscription(user.id))) return <Locked />;

  const id = Number((await params).id);
  const detail = Number.isInteger(id) ? await getWorkoutDetail(id) : null;
  if (!detail || detail.workout.client_id !== user.id) notFound();
  const { workout, exercises } = detail;
  const selfMade = workout.trainer_id === null;

  return (
    <div className="grid gap-5">
      <div className="flex items-center justify-between gap-2">
        <Link href="/client/workouts" className="icon-btn bg-surface text-text" aria-label="Back to workouts">
          <Icon name="chevronLeft" size={22} />
        </Link>
        <Badge tone={STATUS_TONE[workout.status]}>{workout.status}</Badge>
      </div>

      <div>
        <h1 className="text-[32px] leading-[1.15] tracking-[-0.5px]">{workout.name}</h1>
        <p className="mt-1 text-sm text-muted">
          {fmtDate(workout.scheduled_date, { weekday: "long", day: "numeric", month: "long" })}
          {workout.trainer_name && ` · by ${workout.trainer_name}`}
        </p>
        {workout.notes && (
          <p className="mt-3 flex gap-2.5 rounded-2xl bg-surface p-3.5 text-sm text-text-body">
            <Icon name="chat" size={18} className="mt-0.5 text-mauve" /><span>{workout.notes}</span>
          </p>
        )}
        {selfMade && (
          <div className="mt-3 flex gap-2">
            <Link href={`/client/workouts/new?edit=${workout.id}`} className="btn-secondary btn-sm"><Icon name="edit" size={16} />Edit</Link>
            <ActionButton url={`/api/workouts/${workout.id}`} method="DELETE" className="btn-danger btn-sm"
              confirm="Delete this workout and its logged sets?" redirectTo="/client/workouts">
              Delete
            </ActionButton>
          </div>
        )}
      </div>

      <WorkoutLogger workout={workout} exercises={exercises} />
    </div>
  );
}
