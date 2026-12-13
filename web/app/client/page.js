import Link from "next/link";
import { requirePageUser } from "@/lib/auth";
import { queryOne } from "@/lib/db";
import { getActiveSubscription, getNutritionGoal } from "@/lib/access";
import { getDiary, sumEntries, getCheckinStatus } from "@/lib/data";
import { unreadTotal } from "@/lib/chat";
import { today } from "@/lib/validate";
import { fmtDate, greeting } from "@/lib/format";
import { Badge, Locked, Avatar, Kicker } from "@/components/ui";
import { Icon } from "@/components/icons";
import { Ring, Macros } from "@/components/charts";
import WeightQuickAdd from "@/components/client/WeightQuickAdd";

export const metadata = { title: "Today" };


// Title row shared by the normal and the "no plan yet" view: date, greeting, avatar → profile
function Header({ user, day }) {
  const firstName = user.full_name.split(" ")[0];
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <Kicker className="mb-1">{fmtDate(day, { weekday: "long", day: "numeric", month: "long" })}</Kicker>
        <h1 className="text-[32px] leading-[1.15] tracking-[-0.5px]">{greeting()}, {firstName}</h1>
      </div>
      <Link href="/client/profile" aria-label="My profile" className="shrink-0 rounded-full">
        <Avatar name={user.full_name} size={44} />
      </Link>
    </div>
  );
}

// A small card that links somewhere, with an icon tile on the left
function Notice({ href, icon, tone, title, text }) {
  const tile = tone === "alert" ? "bg-alert-soft text-alert-dark" : "bg-mauve-soft text-mauve-dark";
  return (
    <Link href={href} className="card flex items-center gap-3.5 p-4">
      <span className={`flex size-11 shrink-0 items-center justify-center rounded-[14px] ${tile}`}><Icon name={icon} size={21} /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold">{title}</span>
        {text && <span className="block text-[13px] text-muted">{text}</span>}
      </span>
      <Icon name="chevronRight" size={20} className="text-muted" />
    </Link>
  );
}

export default async function TodayPage() {
  const user = await requirePageUser(["client"]);
  const sub = await getActiveSubscription(user.id);
  const day = today();

  if (!sub) {
    return (
      <div className="grid gap-5">
        <Header user={user} day={day} />
        <Locked title="Choose a plan to get started" />
      </div>
    );
  }

  const [entries, goal, nextWorkout, lastWeight, checkin] = await Promise.all([
    getDiary(user.id, day),
    getNutritionGoal(user.id, day),
    queryOne(
      `SELECT w.id, w.name, w.scheduled_date,
              (SELECT count(*) FROM workout_exercises we WHERE we.workout_id = w.id) AS exercises
       FROM workouts w
       WHERE w.client_id = $1 AND w.status = 'planned' AND w.scheduled_date >= $2
       ORDER BY w.scheduled_date LIMIT 1`,
      [user.id, day]
    ),
    queryOne("SELECT weight_kg, log_date FROM body_weight_logs WHERE client_id = $1 ORDER BY log_date DESC LIMIT 1", [user.id]),
    getCheckinStatus(user.id),
  ]);
  const unread = await unreadTotal(user);
  const t = sumEntries(entries);
  const remaining = goal ? goal.kcal - t.kcal : null;
  const nf = (n) => Math.round(n).toLocaleString("en-GB");
  const workoutToday = nextWorkout?.scheduled_date === day;

  return (
    <div className="grid gap-5">
      <Header user={user} day={day} />

      {/* Calories: ring + macros */}
      <Link href="/client/diary" className="card card-main flex flex-col items-center gap-4 rounded-[28px] p-[22px]" aria-label="Open the food diary">
        {remaining === null ? (
          <Ring value={t.kcal} max={0} label={nf(t.kcal)} sublabel="kcal eaten · no goal set yet" />
        ) : remaining >= 0 ? (
          <Ring value={t.kcal} max={goal.kcal} label={nf(remaining)} sublabel={`kcal left of ${nf(goal.kcal)}`} />
        ) : (
          <Ring value={t.kcal} max={goal.kcal} label={nf(-remaining)} sublabel={`kcal over ${nf(goal.kcal)}`} />
        )}
        <Macros totals={t} goal={goal} />
      </Link>

      {unread > 0 && (
        <Notice href="/client/chat" icon="chat" title={`${unread} new message${unread > 1 ? "s" : ""}`}
          text={`from ${sub.trainer_name ?? "your trainer"}`} />
      )}

      {/* Next workout: cocoa hero card */}
      {nextWorkout ? (
        <Link href={`/client/workouts/${nextWorkout.id}`} className="hero flex items-center gap-4 px-5 py-[18px]">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-hero-kicker/15 text-hero-kicker">
            <Icon name="dumbbell" size={24} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="kicker block tracking-[1px]">{workoutToday ? "Today" : fmtDate(nextWorkout.scheduled_date)}</span>
            <span className="block text-[17px] font-bold text-on-hero">{nextWorkout.name}</span>
            <span className="block text-[13px] text-on-hero-muted">{nextWorkout.exercises} exercises · {workoutToday ? "tap to start" : "next workout"}</span>
          </span>
          <Icon name="chevronRight" size={22} className="text-on-hero" />
        </Link>
      ) : (
        <div className="card flex items-center gap-3.5 p-4">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-surface-sunk text-muted"><Icon name="dumbbell" size={21} /></span>
          <p className="flex-1 text-sm text-muted">
            No planned workouts.{" "}
            {sub.type === "TOOLS_ONLY" && <Link href="/client/workouts/new" className="link">Plan one</Link>}
          </p>
        </div>
      )}

      {/* Weight + check-in tiles */}
      <div className="grid grid-cols-2 gap-3">
        <Link href="/client/progress" className="card flex flex-col gap-1 p-4">
          <span className="text-xs font-semibold text-muted">Weight</span>
          {lastWeight ? (
            <>
              <span className="font-display text-2xl tabular-nums">{lastWeight.weight_kg}<span className="font-sans text-[13px] text-muted"> kg</span></span>
              <span className="text-xs font-semibold text-muted">{fmtDate(lastWeight.log_date)}</span>
            </>
          ) : <span className="font-display text-2xl">-</span>}
        </Link>
        {checkin ? (
          <Link href="/client/progress" className="card flex flex-col gap-1 p-4">
            <span className="text-xs font-semibold text-muted">Check-in</span>
            <span className="font-display text-2xl">
              {checkin.state === "upcoming" ? fmtDate(checkin.next_due, { weekday: "long" }) : checkin.state === "overdue" ? "Overdue" : "Today"}
            </span>
            <span className={`text-xs font-semibold ${checkin.state === "overdue" ? "text-alert-dark" : "text-mauve"}`}>
              {checkin.state === "overdue" ? `since ${fmtDate(checkin.next_due)}` : "Photos + weight"}
            </span>
          </Link>
        ) : (
          <Link href="/client/progress" className="card flex flex-col gap-1 p-4">
            <span className="text-xs font-semibold text-muted">Check-in</span>
            <span className="font-display text-2xl">Photos</span>
            <span className="text-xs font-semibold text-mauve">Track your progress</span>
          </Link>
        )}
      </div>

      <section className="card grid gap-3" aria-labelledby="log-weight">
        <h2 id="log-weight" className="text-[19px]">Log today&apos;s weight</h2>
        <WeightQuickAdd defaultWeight={lastWeight?.weight_kg} />
      </section>

      {/* Plan */}
      <section className="card" aria-labelledby="my-plan">
        <div className="flex items-center gap-3">
          {sub.trainer_name ? <Avatar name={sub.trainer_name} size={44} tone="cocoa" /> : (
            <span className="flex size-11 items-center justify-center rounded-full bg-surface-sunk text-muted"><Icon name="dumbbell" size={20} /></span>
          )}
          <div className="min-w-0 flex-1">
            <h2 id="my-plan" className="font-sans text-sm font-bold">{sub.type === "WITH_TRAINER" ? `Coached by ${sub.trainer_name}` : "Tools only"}</h2>
            <p className="text-[13px] text-muted">Renews on {fmtDate(sub.current_period_end)}</p>
          </div>
          <Badge tone="green">Active</Badge>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {sub.trainer_id && <Link href={`/trainers/${sub.trainer_id}`} className="btn-secondary btn-sm">Trainer profile</Link>}
          <Link href="/client/plan" className="btn-secondary btn-sm">Manage plan</Link>
        </div>
      </section>
    </div>
  );
}
