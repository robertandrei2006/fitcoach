import { requirePageUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { MUSCLE_GROUPS } from "@/lib/format";
import { PageHeader, Chip, Empty, BackButton } from "@/components/ui";
import { Icon } from "@/components/icons";
import ExerciseForm from "@/components/trainer/ExerciseForm";
import { ActionButton } from "@/components/api";

export const metadata = { title: "Exercise library" };

const cap = (s) => s[0].toUpperCase() + s.slice(1);

export default async function ExercisesPage({ searchParams }) {
  const user = await requirePageUser(["trainer"]);
  const sp = await searchParams;
  const group = MUSCLE_GROUPS.includes(sp.group) ? sp.group : null;
  const q = String(sp.q ?? "").trim().slice(0, 60);
  const exercises = await query(
    `SELECT e.*, u.full_name AS author,
            (SELECT count(*) FROM workout_exercises we WHERE we.exercise_id = e.id) AS used
     FROM exercises e LEFT JOIN users u ON u.id = e.created_by
     WHERE e.is_active ORDER BY e.muscle_group, e.name`
  );
  // filter the (small) library on the page: same query as before, nothing new sent to the database
  const needle = q.toLowerCase();
  const shown = exercises
    .filter((e) => (!group || e.muscle_group === group) && (!needle || `${e.name} ${e.muscle_group} ${e.equipment ?? ""}`.toLowerCase().includes(needle)))
    .sort((a, b) => b.used - a.used || a.name.localeCompare(b.name));
  const mine = exercises.filter((e) => e.created_by === user.id).length;
  const href = (g) => {
    const p = new URLSearchParams();
    if (g) p.set("group", g);
    if (q) p.set("q", q);
    const s = p.toString();
    return s ? `/trainer/exercises?${s}` : "/trainer/exercises";
  };

  return (
    <div className="grid grid-cols-1 gap-5">
      <BackButton href="/trainer/profile" label="Back to my profile" />
      <PageHeader kicker={`${exercises.length} exercises · ${mine} added by you`} title="Exercise library"
        subtitle="Shared by all trainers on FitCoach" />

      <details className="card card-main group md:p-6">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
          <span className="flex items-center gap-2.5 text-[15px] font-bold"><span className="flex size-9 items-center justify-center rounded-xl bg-mauve text-on-mauve"><Icon name="plus" size={18} /></span>New exercise</span>
          <Icon name="chevronDown" size={18} className="text-muted transition group-open:rotate-180" />
        </summary>
        <div className="mt-4"><ExerciseForm /></div>
      </details>

      <div className="flex flex-wrap items-center gap-3">
        <form action="/trainer/exercises" role="search" className="relative w-full md:w-[360px]">
          {group && <input type="hidden" name="group" value={group} />}
          <Icon name="search" size={18} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" />
          <input type="search" name="q" defaultValue={q} placeholder="Search by name, muscle or equipment" aria-label="Search exercises" className="input bg-surface pl-10" />
        </form>
        <nav aria-label="Muscle group" className="-mx-4 flex w-[calc(100%+2rem)] min-w-0 gap-1.5 overflow-x-auto px-4 md:mx-0 md:w-auto md:flex-1 md:flex-wrap md:px-0">
          <Chip href={href(null)} active={!group}>All</Chip>
          {MUSCLE_GROUPS.map((g) => <Chip key={g} href={href(g)} active={group === g}>{cap(g)}</Chip>)}
        </nav>
      </div>

      {shown.length === 0 ? <Empty>No exercise matches. Try another word or muscle group.</Empty> : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {shown.map((e) => (
            <li key={e.id} className="card flex flex-col gap-3 p-3">
              <div className="flex aspect-[2.2] items-center justify-center rounded-2xl bg-surface-sunk text-muted" aria-hidden="true">
                <Icon name="dumbbell" size={30} />
              </div>
              <div className="flex flex-1 flex-col gap-0.5 px-1">
                <p className="text-[15px] font-bold">{e.name}</p>
                <p className="text-[13px] text-muted">{cap(e.muscle_group)}{e.equipment ? ` · ${e.equipment}` : ""}</p>
                <p className="mt-1 text-[13px] font-semibold">In {e.used} workout{e.used === 1 ? "" : "s"}</p>
                {e.author && <p className="text-xs text-muted">Added by {e.created_by === user.id ? "you" : e.author}</p>}
              </div>
              {e.created_by === user.id && (
                <ActionButton url={`/api/exercises/${e.id}`} method="DELETE" confirm={`Delete ${e.name}?`} className="btn-secondary btn-sm w-full text-alert-dark">Delete</ActionButton>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
