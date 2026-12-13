import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePageUser } from "@/lib/auth";
import { trainerHasClient } from "@/lib/access";
import { getWorkoutDetail, listExercises } from "@/lib/data";
import { PageHeader, BackButton } from "@/components/ui";
import WorkoutBuilder from "@/components/WorkoutBuilder";

export const metadata = { title: "Edit workout" };

export default async function EditWorkoutPage({ params }) {
  const user = await requirePageUser(["trainer"]);
  const id = Number((await params).id);
  const detail = Number.isInteger(id) ? await getWorkoutDetail(id) : null;
  if (!detail || detail.workout.trainer_id === null || !(await trainerHasClient(user.id, detail.workout.client_id))) notFound();

  return (
    <div className="mx-auto grid max-w-4xl gap-5">
      <div>
        <BackButton href={`/trainer/workouts/${id}`} label="Back to the workout" className="mb-3" />
        <nav aria-label="Breadcrumb" className="hidden text-[13px] md:block">
          <Link href={`/trainer/clients/${detail.workout.client_id}?tab=workouts`} className="link inline-flex min-h-11 items-center">{detail.workout.client_name}</Link>
          <span className="text-muted"> / </span>
          <Link href={`/trainer/workouts/${id}`} className="link inline-flex min-h-11 items-center">{detail.workout.name}</Link>
        </nav>
        <PageHeader kicker={`For ${detail.workout.client_name}`} title="Edit workout" />
      </div>
      <WorkoutBuilder library={await listExercises()} initial={detail} doneHref="/trainer/workouts/:id"
        draftKey={`fc-workout-draft:${user.id}:edit-${id}`} />
    </div>
  );
}
