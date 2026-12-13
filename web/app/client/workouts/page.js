import Link from "next/link";
import { requirePageUser } from "@/lib/auth";
import { getActiveSubscription } from "@/lib/access";
import { listWorkouts } from "@/lib/data";
import { today } from "@/lib/validate";
import { addDays, fmtDate } from "@/lib/format";
import { Badge, Empty, Locked, Kicker, STATUS_TONE } from "@/components/ui";
import { Icon } from "@/components/icons";

export const metadata = { title: "Workouts" };

const DAY_LETTERS = ["M", "T", "W", "T", "F", "S", "S"];

// Monday of the week of `day` ('YYYY-MM-DD')
function mondayOf(day) {
  const wd = (new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7; // 0 = Monday
  return addDays(day, -wd);
}

// This week: one circle per day. Done = sage with a check, planned = mauve ring, nothing = track.
function WeekStrip({ workouts, day }) {
  const monday = mondayOf(day);
  const days = DAY_LETTERS.map((letter, i) => {
    const date = addDays(monday, i);
    const ws = workouts.filter((w) => w.scheduled_date === date);
    const state = ws.some((w) => w.status === "done") ? "done" : ws.some((w) => w.status === "planned") ? "planned" : ws.length ? "skipped" : "none";
    return { letter, date, state, name: ws[0]?.name };
  });
  const planned = days.filter((d) => d.state !== "none").length;
  const done = days.filter((d) => d.state === "done").length;
  const words = { done: "done", planned: "planned", skipped: "skipped", none: "rest day" };

  return (
    <section className="card" aria-labelledby="this-week">
      <div className="flex items-baseline justify-between">
        <h2 id="this-week" className="font-sans text-[15px] font-bold">This week</h2>
        <p className="text-[13px] font-semibold text-muted">{done} of {planned} done</p>
      </div>
      <ol className="mt-3 grid grid-cols-7 gap-1 text-center">
        {days.map((d) => (
          <li key={d.date} className="flex flex-col items-center gap-1.5">
            <span className={`text-xs ${d.date === day ? "font-extrabold text-text underline decoration-2 underline-offset-4" : "font-semibold text-muted"}`} aria-hidden="true">{d.letter}</span>
            <span
              className={`flex size-[30px] items-center justify-center rounded-full ${
                d.state === "done" ? "bg-sage text-on-sage"
                  : d.state === "planned" ? "border-2 border-mauve"
                  : d.state === "skipped" ? "border-2 border-dashed border-border-strong"
                  : "bg-track"}`}
            >
              {d.state === "done" && <Icon name="check" size={16} strokeWidth={2.5} />}
            </span>
            <span className="sr-only">{d.date === day ? "Today, " : ""}{fmtDate(d.date, { weekday: "long" })}: {d.name ? `${d.name}, ${words[d.state]}` : words.none}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function WorkoutRow({ w, day }) {
  return (
    <li>
      <Link href={`/client/workouts/${w.id}`} className="card flex items-center justify-between gap-3 px-4 py-3.5">
        <span className="min-w-0">
          <span className="block text-[15px] font-bold">{w.name}</span>
          <span className="block text-[13px] text-muted">
            {w.scheduled_date === day ? "Today" : fmtDate(w.scheduled_date)} · {w.exercises} exercises
            {w.status !== "planned" && ` · ${w.sets_logged}/${w.sets_target} sets`}
            {w.trainer_name ? "" : " · self-made"}
          </span>
        </span>
        {w.status === "planned" ? <Icon name="chevronRight" size={20} className="shrink-0 text-muted" /> : <Badge tone={STATUS_TONE[w.status]}>{w.status}</Badge>}
      </Link>
    </li>
  );
}

export default async function WorkoutsPage() {
  const user = await requirePageUser(["client"]);
  const sub = await getActiveSubscription(user.id);
  if (!sub) return <Locked />;

  const day = today();
  const [upcoming, history] = await Promise.all([
    listWorkouts(user.id, { from: day, limit: 20 }),
    listWorkouts(user.id, { from: addDays(day, -60), to: addDays(day, -1), limit: 40 }),
  ]);
  const done30 = history.filter((w) => w.status === "done" && w.scheduled_date >= addDays(day, -30)).length;
  const next = upcoming.find((w) => w.status === "planned");
  const rest = upcoming.filter((w) => w !== next);
  const trainerFirst = sub.trainer_name?.split(" ")[0];

  return (
    <div className="grid gap-5">
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <Kicker className="mb-1">{trainerFirst ? `Plan by ${trainerFirst}` : "Your own plan"}</Kicker>
          <h1 className="text-[32px] leading-tight tracking-[-0.5px]">Workouts</h1>
        </div>
        <Link href="/client/workouts/new" className="btn-secondary btn-sm"><Icon name="plus" size={16} />New</Link>
      </div>

      <WeekStrip workouts={[...history, ...upcoming]} day={day} />

      {next ? (
        <section className="hero card-main grid gap-3 rounded-[28px] p-[22px]" aria-labelledby="next-workout">
          <div className="flex items-baseline justify-between gap-2">
            <p className="kicker tracking-[1px]">{next.scheduled_date === day ? "Today" : fmtDate(next.scheduled_date)}</p>
            <p className="text-[13px] text-on-hero-muted">{next.exercises} exercises</p>
          </div>
          <h2 id="next-workout" className="text-[30px] leading-tight text-on-hero">{next.name}</h2>
          {next.trainer_name ? (
            <p className="text-sm text-on-hero-muted">Planned by {next.trainer_name}</p>
          ) : <p className="text-sm text-on-hero-muted">Self-made workout</p>}
          <Link href={`/client/workouts/${next.id}`} className="btn btn-lg mt-1 bg-peach text-hero hover:brightness-105">
            {next.scheduled_date === day ? "Start workout" : "View workout"}
          </Link>
        </section>
      ) : (
        <Empty>
          {sub.type === "WITH_TRAINER" ? "Your trainer has not planned the next workouts yet." : "Plan your next workout."}
        </Empty>
      )}

      {rest.length > 0 && (
        <section aria-labelledby="coming-up" className="grid gap-2.5">
          <h2 id="coming-up" className="kicker font-sans">Coming up</h2>
          <ul className="grid gap-2.5">{rest.map((w) => <WorkoutRow key={w.id} w={w} day={day} />)}</ul>
        </section>
      )}

      <section aria-labelledby="done" className="grid gap-2.5">
        <h2 id="done" className="kicker font-sans">History · {done30} done in 30 days</h2>
        {history.length ? (
          <ul className="grid gap-2.5">{history.map((w) => <WorkoutRow key={w.id} w={w} day={day} />)}</ul>
        ) : (
          <Empty>No past workouts yet.</Empty>
        )}
      </section>
    </div>
  );
}
