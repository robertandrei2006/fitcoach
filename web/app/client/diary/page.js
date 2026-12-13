import Link from "next/link";
import { requirePageUser } from "@/lib/auth";
import { getActiveSubscription, getNutritionGoal } from "@/lib/access";
import { getDiary, sumEntries, getRecentFoods, getMealCounts } from "@/lib/data";
import { today } from "@/lib/validate";
import { addDays, fmtDate, MEALS, MEAL_LABELS } from "@/lib/format";
import { Locked } from "@/components/ui";
import { Icon } from "@/components/icons";
import { Macros } from "@/components/charts";
import DiaryEntry from "@/components/client/DiaryEntry";
import AddFood from "@/components/client/AddFood";
import { ActionButton } from "@/components/api";
import EnterOnAdd from "@/components/EnterOnAdd";

export const metadata = { title: "Food diary" };

const nf = (n) => Math.round(n).toLocaleString("en-GB");

export default async function DiaryPage({ searchParams }) {
  const user = await requirePageUser(["client"]);
  if (!(await getActiveSubscription(user.id))) return <Locked />;

  const sp = await searchParams;
  const day = /^\d{4}-\d{2}-\d{2}$/.test(sp.date ?? "") ? sp.date : today();
  const yesterday = addDays(day, -1);
  const [entries, goal, recent, yesterdayCounts] = await Promise.all([
    getDiary(user.id, day),
    getNutritionGoal(user.id, day),
    getRecentFoods(user.id),
    getMealCounts(user.id, yesterday),
  ]);
  const t = sumEntries(entries);
  const isToday = day === today();
  const left = goal ? goal.kcal - t.kcal : null;

  return (
    <div className="grid gap-4">
      {/* Title + date navigation */}
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-[32px] leading-tight tracking-[-0.5px]">Diary</h1>
        <nav aria-label="Day" className="flex items-center">
          <Link href={`/client/diary?date=${addDays(day, -1)}`} className="flex size-11 items-center justify-center rounded-full text-text hover:bg-surface" aria-label="Previous day">
            <Icon name="chevronLeft" size={20} />
          </Link>
          <p className="min-w-16 text-center text-sm font-bold" aria-live="polite">
            {isToday ? "Today" : fmtDate(day, { weekday: "short", day: "numeric", month: "short" })}
          </p>
          <Link href={`/client/diary?date=${addDays(day, 1)}`} className="flex size-11 items-center justify-center rounded-full text-text hover:bg-surface" aria-label="Next day">
            <Icon name="chevronRight" size={20} />
          </Link>
        </nav>
      </div>

      {/* Summary: eaten / goal / left */}
      <section className="card card-main grid gap-4" aria-label="Calories">
        <div className="grid grid-cols-3 gap-2">
          <div>
            <p className="text-xs font-semibold text-muted">Eaten</p>
            <p className="font-display text-[26px] leading-tight tabular-nums">{nf(t.kcal)}</p>
          </div>
          <div>
            <p className="text-xs font-semibold text-muted">Goal</p>
            <p className="font-display text-[26px] leading-tight tabular-nums">{goal ? nf(goal.kcal) : "-"}</p>
          </div>
          <div className="text-right">
            <p className="text-xs font-semibold text-muted">{left !== null && left < 0 ? "Over" : "Left"}</p>
            <p className={`font-display text-[26px] leading-tight tabular-nums ${left !== null && left < 0 ? "text-alert-dark" : "text-mauve"}`}>
              {left === null ? "-" : nf(Math.abs(left))}
            </p>
          </div>
        </div>
        <Macros totals={t} goal={goal} />
      </section>

      {/* a food just added slides into its meal */}
      <EnterOnAdd>
      {MEALS.map((meal) => {
        const items = entries.filter((e) => e.meal_type === meal);
        const kcal = items.reduce((s, e) => s + e.kcal, 0);
        const canCopy = yesterdayCounts[meal] > 0 && items.length === 0;
        return (
          <section key={meal} className="card" aria-labelledby={`meal-${meal}`}>
            <div className="flex items-baseline justify-between gap-2">
              <h2 id={`meal-${meal}`} className="text-[21px]">{MEAL_LABELS[meal]}</h2>
              <span className="text-[13px] font-bold text-muted tabular-nums">{nf(kcal)} kcal</span>
            </div>
            {items.length > 0 && (
              <ul className="mt-2 divide-y divide-divider border-t border-divider">
                {items.map((e) => <DiaryEntry key={e.id} entry={e} />)}
              </ul>
            )}
            <div className="mt-3 flex flex-wrap items-start gap-2">
              {canCopy && (
                <ActionButton url="/api/food-logs/copy" body={{ meal_type: meal, from_date: yesterday, to_date: day }}
                  className="btn-dark w-full whitespace-normal" wrapClassName="min-w-0 flex-1">
                  Copy yesterday&apos;s {MEAL_LABELS[meal].toLowerCase()} ({yesterdayCounts[meal]})
                </ActionButton>
              )}
              <AddFood meal={meal} mealLabel={MEAL_LABELS[meal]} date={day} recent={recent} compact={canCopy} />
            </div>
          </section>
        );
      })}
      </EnterOnAdd>
    </div>
  );
}
