import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePageUser } from "@/lib/auth";
import { getActiveSubscription } from "@/lib/access";
import { listExercises, getWorkoutDetail } from "@/lib/data";
import { today } from "@/lib/validate";
import { Locked, PageHeader } from "@/components/ui";
import WorkoutBuilder from "@/components/WorkoutBuilder";
import { Icon } from "@/components/icons";

export const metadata = { title: "Plan a workout" };

// Self-made workouts (?edit=<id> to edit one)
export default async function NewWorkoutPage({ searchParams }) {
  const user = await requirePageUser(["client"]);
  if (!(await getActiveSubscription(user.id))) return <Locked />;

  const editId = Number((await searchParams).edit);
  let initial = null;
  if (editId) {
    initial = await getWorkoutDetail(editId);
    if (!initial || initial.workout.client_id !== user.id || initial.workout.trainer_id !== null) notFound();
  }

  return (
    <div>
      <Link href="/client/workouts" className="icon-btn mb-4 bg-surface text-text" aria-label="Back to workouts">
        <Icon name="chevronLeft" size={22} />
      </Link>
      <PageHeader title={initial ? "Edit workout" : "Plan a workout"} />
      <WorkoutBuilder library={await listExercises()} initial={initial} defaultDate={today()} doneHref="/client/workouts/:id"
        draftKey={`fc-workout-draft:${user.id}:${initial ? `edit-${editId}` : "new"}`} />
    </div>
  );
}
