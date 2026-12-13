import Link from "next/link";
import { requirePageUser } from "@/lib/auth";
import { queryOne } from "@/lib/db";
import { getActiveSubscription, getNutritionGoal } from "@/lib/access";
import { getCities, getGoalHistory } from "@/lib/data";
import { fmtDate } from "@/lib/format";
import { Card, Avatar, Kicker } from "@/components/ui";
import { Icon } from "@/components/icons";
import { LogoutButton } from "@/components/nav";
import { ThemeSwitch } from "@/components/ThemeToggle";
import ClientProfileForm from "@/components/client/ClientProfileForm";
import PasswordForm from "@/components/PasswordForm";
import GoalForm from "@/components/GoalForm";
import MyReports from "@/components/moderation/MyReports";
import { myReports } from "@/lib/moderation";

export const metadata = { title: "My profile" };

export default async function ProfilePage() {
  const user = await requirePageUser(["client"]);
  const [profile, cities, sub, reports] = await Promise.all([
    queryOne(
      `SELECT u.full_name, u.email, cp.* FROM users u JOIN client_profiles cp ON cp.user_id = u.id WHERE u.id = $1`,
      [user.id]
    ),
    getCities(),
    getActiveSubscription(user.id),
    myReports(user.id),
  ]);
  const goal = sub ? await getNutritionGoal(user.id) : null;
  const goals = sub?.type === "TOOLS_ONLY" ? await getGoalHistory(user.id) : [];

  return (
    <div className="grid gap-5">
      <Link href="/client" className="icon-btn bg-surface text-text" aria-label="Back to Today">
        <Icon name="chevronLeft" size={22} />
      </Link>

      <div className="flex items-center gap-4">
        <Avatar name={profile.full_name} size={64} />
        <div className="min-w-0">
          <h1 className="text-[32px] leading-tight tracking-[-0.5px] wrap-anywhere">My profile</h1>
          <p className="truncate text-sm text-muted">{profile.email}</p>
        </div>
      </div>

      <Card title="Appearance">
        <p className="mb-3 text-sm text-muted">Auto follows the setting of your phone or computer.</p>
        <ThemeSwitch className="w-full" />
      </Card>

      <Link href="/client/plan" className="card flex items-center gap-3.5 p-4">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-surface-sunk text-muted"><Icon name="calendar" size={21} /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold">My plan</span>
          <span className="block text-[13px] text-muted">
            {sub ? (sub.type === "WITH_TRAINER" ? `Coached by ${sub.trainer_name}` : "Tools only") : "No active subscription"} · payments
          </span>
        </span>
        <Icon name="chevronRight" size={20} className="text-muted" />
      </Link>

      <Card title="Personal details">
        <ClientProfileForm profile={profile} cities={cities} />
      </Card>

      {sub && (
        <Card title="Nutrition goal">
          {goal ? (
            <p className="mb-4 text-sm text-muted">
              Current: <b className="text-text">{goal.kcal} kcal</b> · P {goal.protein_g} g · C {goal.carbs_g} g · F {goal.fat_g} g (since {fmtDate(goal.valid_from)})
            </p>
          ) : <p className="mb-4 text-sm text-muted">No goal set yet.</p>}
          {sub.type === "TOOLS_ONLY" ? (
            <GoalForm goals={goals} />
          ) : (
            <p className="text-sm text-muted">Your goals are set by your trainer, {sub.trainer_name}.</p>
          )}
        </Card>
      )}

      <Card title="Change password">
        <PasswordForm />
      </Card>

      <section aria-labelledby="my-reports" className="grid gap-2.5">
        <Kicker><span id="my-reports">My reports</span></Kicker>
        <div className="card py-2"><MyReports reports={reports} /></div>
      </section>

      <LogoutButton className="btn-secondary w-full" />
    </div>
  );
}
