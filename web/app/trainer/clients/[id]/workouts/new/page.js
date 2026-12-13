import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePageUser } from "@/lib/auth";
import { queryOne } from "@/lib/db";
import { trainerHasClient } from "@/lib/access";
import { listExercises } from "@/lib/data";
import { today } from "@/lib/validate";
import { PageHeader, BackButton } from "@/components/ui";
import WorkoutBuilder from "@/components/WorkoutBuilder";

export const metadata = { title: "New workout" };

export default async function NewClientWorkout({ params }) {
  const user = await requirePageUser(["trainer"]);
  const clientId = Number((await params).id);
  if (!Number.isInteger(clientId) || !(await trainerHasClient(user.id, clientId))) notFound();
  const client = await queryOne("SELECT full_name FROM users WHERE id = $1", [clientId]);

  return (
    <div className="mx-auto grid max-w-4xl gap-5">
      <div>
        <BackButton href={`/trainer/clients/${clientId}?tab=workouts`} label={`Back to ${client.full_name}`} className="mb-3" />
        <nav aria-label="Breadcrumb" className="hidden text-[13px] md:block">
          <Link href="/trainer" className="link inline-flex min-h-11 items-center">Clients</Link>
          <span className="text-muted"> / </span>
          <Link href={`/trainer/clients/${clientId}?tab=workouts`} className="link inline-flex min-h-11 items-center">{client.full_name}</Link>
        </nav>
        <PageHeader kicker={`For ${client.full_name}`} title="New workout" />
      </div>
      <WorkoutBuilder library={await listExercises()} clientId={clientId} defaultDate={today()} doneHref="/trainer/workouts/:id"
        draftKey={`fc-workout-draft:${user.id}:new-for-${clientId}`} />
    </div>
  );
}
