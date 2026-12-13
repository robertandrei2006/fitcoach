import Link from "next/link";
import { requirePageUser } from "@/lib/auth";
import { queryOne } from "@/lib/db";
import { getTrainerClients, getTrainerEarnings } from "@/lib/data";
import { getSettings } from "@/lib/access";
import { today } from "@/lib/validate";
import { GOALS, fmtDate, greeting, round } from "@/lib/format";
import { Badge, Empty, Avatar, Kicker, StatTile } from "@/components/ui";
import { Icon } from "@/components/icons";

export const metadata = { title: "My clients" };

function adherence(c) {
  if (!c.goal_kcal || !c.avg_kcal_7d) return null;
  return Math.round((c.avg_kcal_7d / c.goal_kcal) * 100);
}

// One status per client, most urgent first
function status(c, day) {
  if (c.next_checkin && c.next_checkin < day) return { tone: "red", text: "Check-in late" };
  if (c.unread_messages > 0) return { tone: "mauve", text: `${c.unread_messages} new message${c.unread_messages > 1 ? "s" : ""}` };
  if (c.workouts_total_14d > 0 && c.workouts_done_14d === 0) return { tone: "red", text: "No workouts" };
  return { tone: "green", text: "On track" };
}

function change(c) {
  if (c.weight_change_30d === null) return null;
  const good = (c.goal === "lose_fat") === (c.weight_change_30d < 0);
  return { text: `${c.weight_change_30d > 0 ? "+" : ""}${round(c.weight_change_30d, 1)} kg`, good };
}

// "Needs your attention": built from the same client rows, no extra query
function attentionItems(clients, day) {
  const items = [];
  for (const c of clients) {
    if (c.next_checkin && c.next_checkin < day) {
      items.push({ key: `ci-${c.id}`, icon: "calendar", tone: "alert", title: `${c.full_name.split(" ")[0]}'s check-in is late`,
        text: `Was due ${fmtDate(c.next_checkin)}`, href: `/trainer/clients/${c.id}`, cta: "Open client" });
    }
  }
  for (const c of clients) {
    if (c.workouts_total_14d > 0 && c.workouts_done_14d === 0) {
      items.push({ key: `wo-${c.id}`, icon: "clock", tone: "alert", title: `${c.full_name.split(" ")[0]} has not trained in 14 days`,
        text: `0 of ${c.workouts_total_14d} planned workouts done`, href: `/trainer/clients/${c.id}`, cta: "Open client" });
    }
  }
  const unread = clients.filter((c) => c.unread_messages > 0);
  if (unread.length) {
    const n = unread.reduce((s, c) => s + c.unread_messages, 0);
    items.push({ key: "unread", icon: "chat", tone: "peach", title: `${n} unread message${n > 1 ? "s" : ""}`,
      text: unread.map((c) => c.full_name.split(" ")[0]).join(" and "), href: "/trainer/chat", cta: "Open messages" });
  }
  return items;
}

const ICON_TONES = { alert: "bg-alert-soft text-alert-dark", peach: "bg-peach-100 text-peach-700", sage: "bg-sage-soft text-sage" };

export default async function TrainerDashboard() {
  const user = await requirePageUser(["trainer"]);
  const day = today();
  const [clients, profile, settings, earnings] = await Promise.all([
    getTrainerClients(user.id, day),
    queryOne("SELECT rating_avg, rating_count, accepting_clients FROM trainer_profiles WHERE user_id = $1", [user.id]),
    getSettings(),
    getTrainerEarnings(user.id), // same numbers as the Earnings page
  ]);
  const earnedNow = earnings.current?.net ?? 0;
  const paymentsNow = earnings.current?.payments ?? 0;
  const overdue = clients.filter((c) => c.next_checkin && c.next_checkin < day).length;
  const done14 = clients.reduce((s, c) => s + c.workouts_done_14d, 0);
  const total14 = clients.reduce((s, c) => s + c.workouts_total_14d, 0);
  const attention = attentionItems(clients, day);
  const first = user.full_name.split(" ")[0];
  const rating = profile.rating_count ? `${profile.rating_avg.toFixed(1)} rating (${profile.rating_count})` : "No reviews yet";

  return (
    <div className="grid grid-cols-1 gap-6 md:gap-7">
      <div className="flex items-start justify-between gap-3">
       <div className="min-w-0">
        <Kicker className="mb-1.5">{fmtDate(day, { weekday: "long", day: "numeric", month: "long" })}</Kicker>
        <h1 className="text-[32px] leading-tight tracking-[-0.5px] md:text-[44px]">{greeting()}, {first}</h1>
       </div>
        <Link href="/trainer/profile" aria-label="My profile" className="shrink-0 rounded-full md:hidden"><Avatar name={user.full_name} size={44} tone="cocoa" /></Link>
      </div>

      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        <StatTile size="lg" label="Active clients" value={clients.length}
          hint={`${profile.accepting_clients ? "Accepting new clients" : "Not accepting new clients"} · ${rating}`} />
        <StatTile size="lg" label="Check-ins overdue" value={overdue} tone={overdue ? "bad" : "default"}
          hint={overdue ? "Waiting for photos" : "All on time"} />
        <StatTile size="lg" label="Workouts · last 14 days" value={done14} unit={`/ ${total14}`} hint="done of planned, all clients" />
        <StatTile size="lg" tone="hero" label="Earned this month" value={Math.round(earnedNow).toLocaleString("en-US")} unit={settings.currency}
          hint={`net · ${paymentsNow} payment${paymentsNow === 1 ? "" : "s"} in ${fmtDate(`${earnings.nowMonth}-15`, { month: "long" })}`} />
      </div>

      {clients.length === 0 ? (
        <Empty action={<Link href="/trainer/profile" className="btn-primary">Complete my profile</Link>}>
          You have no active clients yet. Complete your public profile so clients can find you.
        </Empty>
      ) : (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <section className="card card-main p-0 md:px-6 md:py-5" aria-labelledby="your-clients">
            <div className="hidden items-baseline justify-between pb-3 md:flex">
              <h2 id="your-clients" className="text-[22px]">Your clients</h2>
              <p className="text-[13px] text-muted">{clients.length} active</p>
            </div>
            <h2 className="kicker px-4 pt-4 md:hidden" aria-hidden="true">Your clients</h2>

            {/* Laptop: table */}
            <div className="hidden overflow-x-auto md:block">
            <table className="table">
              <thead>
                <tr className="whitespace-nowrap"><th>Client</th><th>Weight · 30 d</th><th>Kcal · 7 d</th><th>Workouts · 14 d</th><th>Next check-in</th><th><span className="sr-only">Status</span></th></tr>
              </thead>
              <tbody>
                {clients.map((c) => {
                  const adh = adherence(c);
                  const late = c.next_checkin && c.next_checkin < day;
                  const st = status(c, day);
                  const ch = change(c);
                  return (
                    <tr key={c.id}>
                      <td>
                        <Link href={`/trainer/clients/${c.id}`} className="flex min-h-11 items-center gap-3 rounded-xl">
                          <Avatar name={c.full_name} size={40} shape="tile" />
                          <span className="min-w-0">
                            <span className="block font-bold whitespace-nowrap text-text">{c.full_name}</span>
                            <span className="block text-xs whitespace-nowrap text-muted">{GOALS[c.goal]} · since {fmtDate(c.started_at, { day: "numeric", month: "short" })}</span>
                          </span>
                        </Link>
                      </td>
                      <td className="whitespace-nowrap">
                        {c.last_weight ? <span className="font-semibold tabular-nums">{c.last_weight} kg</span> : "-"}
                        {ch && <span className={`block text-xs font-bold ${ch.good ? "text-sage" : "text-amber-700"}`}>{ch.text}</span>}
                      </td>
                      <td className="whitespace-nowrap tabular-nums">
                        {c.avg_kcal_7d ?? "-"} <span className="text-muted">/ {c.goal_kcal ?? "-"}</span>
                        <span className="block text-xs text-muted">{adh !== null ? `${adh}% · ` : ""}{c.days_logged_7d ?? 0}/7 days logged</span>
                      </td>
                      <td className={`tabular-nums ${c.workouts_total_14d > 0 && c.workouts_done_14d === 0 ? "font-bold text-alert-dark" : ""}`}>
                        {c.workouts_done_14d} / {c.workouts_total_14d}
                      </td>
                      <td className={`whitespace-nowrap ${late ? "font-bold text-alert-dark" : ""}`}>
                        {c.next_checkin ? fmtDate(c.next_checkin) : <span className="text-muted">Not scheduled</span>}
                      </td>
                      <td className="text-right"><Badge tone={st.tone}>{st.text}</Badge></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            </div>

            {/* Phone: list */}
            <ul className="divide-y divide-divider px-4 md:hidden">
              {clients.map((c) => {
                const st = status(c, day);
                const ch = change(c);
                return (
                  <li key={c.id}>
                    <Link href={`/trainer/clients/${c.id}`} className="flex items-center gap-3 py-3">
                      <Avatar name={c.full_name} size={44} shape="tile" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-bold">{c.full_name}</span>
                        <span className="block text-[13px] text-muted">
                          {ch ? `${ch.text} · ` : ""}{c.workouts_done_14d}/{c.workouts_total_14d} workouts
                        </span>
                      </span>
                      <Badge tone={st.tone} className="shrink-0">{st.text}</Badge>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>

          <section aria-labelledby="attention" className="order-first grid gap-3 lg:order-none">
            <h2 id="attention" className="kicker font-sans md:font-display md:text-[24px] md:normal-case md:tracking-normal md:text-text">Needs your attention</h2>
            {attention.length ? attention.slice(0, 5).map((a) => (
              <div key={a.key} className="card flex items-start gap-3 p-4 md:p-[18px]">
                <span className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${ICON_TONES[a.tone]}`}><Icon name={a.icon} size={18} /></span>
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-bold">{a.title}</p>
                  <p className="text-[13px] text-muted">{a.text}</p>
                  <Link href={a.href} className="link inline-flex min-h-11 items-center text-sm underline">{a.cta}</Link>
                </div>
              </div>
            )) : (
              <div className="card flex items-center gap-3 p-4">
                <span className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${ICON_TONES.sage}`}><Icon name="check" size={18} /></span>
                <p className="text-sm text-muted">Nothing late. All check-ins on time and no unread messages.</p>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
