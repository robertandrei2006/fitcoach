import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePageUser } from "@/lib/auth";
import { queryOne } from "@/lib/db";
import { trainerHasClient, getNutritionGoal } from "@/lib/access";
import { getWeights, getDailyCalories, getGoalHistory, listWorkouts, getCheckinStatus, getCheckins, getDiary, sumEntries, getPersonalRecords } from "@/lib/data";
import { today } from "@/lib/validate";
import { GOALS, MEAL_LABELS, MEALS, addDays, age, fmtDate, round } from "@/lib/format";
import { Card, Badge, Empty, Avatar, StatTile, BackButton, ActionBar, STATUS_TONE } from "@/components/ui";
import { SegmentedControl } from "@/components/controls";
import { LineChart, BarChart, Macros } from "@/components/charts";
import { Icon } from "@/components/icons";
import GoalForm from "@/components/GoalForm";
import PhotoGallery from "@/components/PhotoGallery";
import ScheduleForm from "@/components/trainer/ScheduleForm";
import RecordsTable from "@/components/RecordsTable";
import OpenChatButton from "@/components/chat/OpenChatButton";
import ReportButton from "@/components/moderation/ReportButton";

export const metadata = { title: "Client" };

const TABS = [
  { value: "overview", label: "Overview" },
  { value: "workouts", label: "Workouts" },
  { value: "nutrition", label: "Nutrition" },
];

function WorkoutList({ workouts, empty, day }) {
  if (!workouts.length) return <Empty>{empty}</Empty>;
  return (
    <ul className="divide-y divide-divider">
      {workouts.map((w) => (
        <li key={w.id}>
          <Link href={`/trainer/workouts/${w.id}`} className="flex items-center justify-between gap-3 py-3">
            <span className="min-w-0">
              <span className="block text-[15px] font-bold">{w.name}</span>
              <span className="block text-[13px] text-muted">
                {w.scheduled_date === day ? "Today" : fmtDate(w.scheduled_date)} · {w.exercises} exercises
                {w.status !== "planned" && ` · ${w.sets_logged}/${w.sets_target} sets`}
                {!w.trainer_id && " · self-made"}
              </span>
            </span>
            <Badge tone={STATUS_TONE[w.status]} className="shrink-0">{w.status}</Badge>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default async function ClientDetailPage({ params, searchParams }) {
  const user = await requirePageUser(["trainer"]);
  const clientId = Number((await params).id);
  if (!Number.isInteger(clientId) || !(await trainerHasClient(user.id, clientId))) notFound();

  const sp = await searchParams;
  const day = today();
  const diaryDay = /^\d{4}-\d{2}-\d{2}$/.test(sp.date ?? "") ? sp.date : day;
  // a diary date in the URL means the Nutrition tab (the day arrows keep it)
  const tab = TABS.some((t) => t.value === sp.tab) ? sp.tab : sp.date ? "nutrition" : "overview";

  const [client, weights, calories, goal, goals, upcoming, recent, checkin, checkins, diary, records] = await Promise.all([
    queryOne(
      `SELECT u.full_name, u.email, cp.*, c.name AS city, s.started_at, s.price_monthly
       FROM users u JOIN client_profiles cp ON cp.user_id = u.id
       LEFT JOIN cities c ON c.id = cp.city_id
       JOIN subscriptions s ON s.client_id = u.id AND s.status = 'active'
       WHERE u.id = $1`,
      [clientId]
    ),
    getWeights(clientId, 90),
    getDailyCalories(clientId, 28, day),
    getNutritionGoal(clientId, day),
    getGoalHistory(clientId),
    listWorkouts(clientId, { from: day, limit: 15 }),
    listWorkouts(clientId, { from: addDays(day, -28), to: addDays(day, -1), limit: 20 }),
    getCheckinStatus(clientId),
    getCheckins(clientId, 20),
    getDiary(clientId, diaryDay),
    getPersonalRecords(clientId),
  ]);
  const totals = sumEntries(diary);
  const first = client.full_name.split(" ")[0];
  const base = `/trainer/clients/${clientId}`;

  const lastWeight = weights.at(-1);
  const delta = weights.length > 1 ? round(lastWeight.weight_kg - weights[0].weight_kg, 1) : null;
  const logged7 = calories.filter((c) => c.day > addDays(day, -7) && c.kcal > 0);
  const avgKcal = logged7.length ? Math.round(logged7.reduce((s, c) => s + c.kcal, 0) / logged7.length) : null;
  const done28 = recent.filter((w) => w.status === "done").length;
  const latest = checkins[0];

  return (
    <div className="grid grid-cols-1 gap-6">
      <div className="grid gap-5">
        <BackButton href="/trainer" label="All clients" />
        <nav aria-label="Breadcrumb" className="hidden text-[13px] md:block">
          <Link href="/trainer" className="link inline-flex min-h-11 items-center">Clients</Link>
          <span className="text-muted"> / </span><span aria-current="page" className="font-semibold">{client.full_name}</span>
        </nav>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <Avatar name={client.full_name} size={56} shape="tile" />
            <div className="min-w-0">
              <h1 className="text-[26px] leading-tight tracking-[-0.5px] md:text-[38px]">{client.full_name}</h1>
              <p className="text-[13px] text-muted md:text-sm">
                {GOALS[client.goal]} · {age(client.birth_date) ?? "?"} years · {client.height_cm ?? "?"} cm · {client.city ?? "-"} · client since {fmtDate(client.started_at)} · {round(client.price_monthly)} RON/month
              </p>
            </div>
          </div>
          <div className="hidden flex-wrap items-center gap-2 md:flex">
            <OpenChatButton clientId={clientId} />
            <a href={`/api/reports/client-progress?client_id=${clientId}&format=pdf`} className="btn-secondary"><Icon name="download" size={16} />Report (PDF)</a>
            <Link href={`${base}/workouts/new`} className="btn-primary"><Icon name="plus" size={16} />New workout</Link>
          </div>
        </div>
        <SegmentedControl label="Client sections" value={tab} className="w-full sm:w-auto sm:justify-self-start"
          items={TABS.map((t) => ({ ...t, href: t.value === "overview" ? base : `${base}?tab=${t.value}` }))} />
      </div>

      {tab === "overview" && (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="grid gap-5">
            <section className="card card-main md:p-6" aria-labelledby="weight">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 id="weight" className="font-sans text-[13px] font-semibold text-muted">Weight · last 90 days</h2>
                  <p className="font-display text-[34px] leading-tight tabular-nums">
                    {lastWeight ? lastWeight.weight_kg : "-"}<span className="font-sans text-sm text-muted"> kg</span>
                  </p>
                </div>
                {delta !== null && <Badge tone={(client.goal === "lose_fat") === (delta < 0) ? "green" : "amber"}>{delta > 0 ? "+" : ""}{delta} kg</Badge>}
              </div>
              <div className="mt-3">
                <LineChart points={weights.map((w) => ({ x: w.log_date, y: w.weight_kg }))} unit=" kg" title="Weight" />
              </div>
            </section>

            <section className="card card-main md:p-6" aria-labelledby="checkins">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 id="checkins" className="text-[22px]">
                  {latest ? `Check-in · ${fmtDate(latest.day, { weekday: "long", day: "numeric", month: "short" })}` : "Check-ins"}
                </h2>
                {checkin?.state === "overdue" && <Badge tone="red">Overdue</Badge>}
              </div>
              <div className="mt-3">
                {checkins.length ? <PhotoGallery checkins={checkins.slice(0, 1)} /> : <Empty>No check-ins yet.</Empty>}
              </div>
              {latest && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface-sunk p-3.5">
                  <p className="text-sm text-text-body">Replies to check-ins go in the chat with {first}.</p>
                  <OpenChatButton clientId={clientId} className="btn-primary btn-sm" label="Reply in chat" />
                </div>
              )}
              <div className="mt-5 border-t border-divider pt-4">
                <h3 className="kicker mb-2 font-sans">Check-in schedule</h3>
                <ScheduleForm clientId={clientId} schedule={checkin} />
              </div>
              {checkins.length > 1 && (
                <details className="mt-4">
                  <summary className="link inline-flex min-h-11 cursor-pointer items-center text-sm">Older check-ins ({checkins.length - 1})</summary>
                  <div className="mt-2"><PhotoGallery checkins={checkins.slice(1)} /></div>
                </details>
              )}
            </section>
          </div>

          {/* Phone: this column dissolves into the page grid (contents) so the stat tiles can come first */}
          <div className="grid gap-4 max-md:contents">
            <div className="grid grid-cols-2 gap-3 max-md:order-first">
              <StatTile label="Workouts" value={done28} unit={`/ ${recent.length}`} hint="done, last 4 weeks" />
              <StatTile label="Calories" value={avgKcal ?? "-"} hint={`avg 7 d · goal ${goal?.kcal ?? "-"}`} />
            </div>
            <Card title="Recent workouts" action={<Link href={`${base}?tab=workouts`} className="link -my-3 inline-flex min-h-11 min-w-11 items-center justify-center text-sm">All</Link>}>
              <WorkoutList workouts={recent.slice(0, 4)} empty="No workouts in the last 4 weeks." day={day} />
            </Card>
            <Card title="Personal records">
              <RecordsTable records={records} limit={5} />
            </Card>
            <a href={`/api/reports/client-progress?client_id=${clientId}&format=pdf`} className="btn-secondary md:hidden"><Icon name="download" size={16} />Progress report (PDF)</a>
            <div className="flex justify-center">
              <ReportButton targetType="user" targetId={clientId} label="Report this client" />
            </div>
          </div>
        </div>
      )}

      {tab === "workouts" && (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
          <Card main title="Coming up" action={<Link href={`${base}/workouts/new`} className="btn-secondary btn-sm"><Icon name="plus" size={16} />New</Link>}>
            <WorkoutList workouts={upcoming} empty="No upcoming workouts. Plan the next one." day={day} />
          </Card>
          <Card main title="Last 4 weeks" action={<span className="text-[13px] text-muted">{done28} of {recent.length} done</span>}>
            <WorkoutList workouts={recent} empty="No workouts in the last 4 weeks." day={day} />
          </Card>
          <Card title="Personal records" className="lg:col-span-2">
            <RecordsTable records={records} limit={12} />
          </Card>
        </div>
      )}

      {tab === "nutrition" && (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
          <Card main title="Daily goals">
            <GoalForm clientId={clientId} goals={goals} />
          </Card>
          <div className="grid gap-5">
            <Card main title="Last 28 days" action={goal && <span className="text-[13px] text-muted">goal {goal.kcal} kcal</span>}>
              <BarChart bars={calories.map((c) => ({ x: c.day, y: c.kcal }))} target={goal?.kcal} title="Calories eaten" unit=" kcal" />
            </Card>
            <Card title="Food diary"
              action={
                <span className="flex items-center gap-1">
                  <Link href={`${base}?tab=nutrition&date=${addDays(diaryDay, -1)}`} className="icon-btn" aria-label="Previous day"><Icon name="chevronLeft" size={18} /></Link>
                  <span className="min-w-20 text-center text-sm font-bold">{diaryDay === day ? "Today" : fmtDate(diaryDay)}</span>
                  <Link href={`${base}?tab=nutrition&date=${addDays(diaryDay, 1)}`} className="icon-btn" aria-label="Next day"><Icon name="chevronRight" size={18} /></Link>
                </span>
              }>
              <p className="mb-3 text-sm text-text-body">
                <b className="font-display text-xl text-text tabular-nums">{Math.round(totals.kcal)}</b> kcal{goal ? ` of ${goal.kcal}` : ""}
              </p>
              {goal && <div className="mb-4"><Macros totals={totals} goal={goal} /></div>}
              {diary.length ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  {MEALS.map((m) => {
                    const rows = diary.filter((e) => e.meal_type === m);
                    return (
                      <div key={m}>
                        <p className="kicker mb-1">{MEAL_LABELS[m]}</p>
                        {rows.length ? (
                          <ul className="divide-y divide-divider text-sm">
                            {rows.map((e) => (
                              <li key={e.id} className="flex justify-between gap-2 py-1.5">
                                <span className="min-w-0">{e.name} <span className="text-muted">{e.grams ? `${e.grams} g` : ""}</span></span>
                                <span className="shrink-0 tabular-nums">{e.kcal}</span>
                              </li>
                            ))}
                          </ul>
                        ) : <p className="text-[13px] text-muted">Nothing logged</p>}
                      </div>
                    );
                  })}
                </div>
              ) : <Empty>Nothing logged on this day.</Empty>}
            </Card>
          </div>
        </div>
      )}
      <ActionBar label="Client actions">
        <OpenChatButton clientId={clientId} className="btn-secondary btn-lg" />
        <Link href={`${base}/workouts/new`} className="btn-primary btn-lg"><Icon name="plus" size={16} />New workout</Link>
      </ActionBar>
    </div>
  );
}
