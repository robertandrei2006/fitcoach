import Link from "next/link";
import { requirePageUser } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import { getActiveSubscription, getSettings } from "@/lib/access";
import { money, fmtDate } from "@/lib/format";
import { Card, PageHeader, Badge, Avatar } from "@/components/ui";
import { Icon } from "@/components/icons";
import Checkout from "@/components/client/Checkout";
import { ActionButton } from "@/components/api";

export const metadata = { title: "My plan" };

export default async function PlanPage({ searchParams }) {
  const user = await requirePageUser(["client"]);
  const sp = await searchParams;
  const [sub, settings, history] = await Promise.all([
    getActiveSubscription(user.id),
    getSettings(),
    query(
      `SELECT p.id, p.amount, p.period_start, p.period_end, p.paid_at, s.type, u.full_name AS trainer_name
       FROM payments p
       JOIN subscriptions s ON s.id = p.subscription_id
       LEFT JOIN users u ON u.id = s.trainer_id
       WHERE s.client_id = $1
       ORDER BY p.paid_at DESC`,
      [user.id]
    ),
  ]);
  const trainerId = Number(sp.trainer);
  const trainer = Number.isInteger(trainerId) && trainerId > 0
    ? await queryOne(
        `SELECT tp.user_id AS id, u.full_name, tp.headline, tp.price_monthly, tp.accepting_clients
         FROM trainer_profiles tp JOIN users u ON u.id = tp.user_id WHERE tp.user_id = $1 AND u.is_active`,
        [trainerId])
    : null;

  return (
    <div className="grid gap-4">
      <Link href="/client/profile" className="icon-btn bg-surface text-text" aria-label="Back to my profile">
        <Icon name="chevronLeft" size={22} />
      </Link>
      <PageHeader kicker="Subscription and payments" title="My plan" />

      {sub ? (
        <Card main title="Current subscription" action={<Badge tone="green">Active</Badge>}>
          <div className="flex items-center gap-3">
            {sub.trainer_name && <Avatar name={sub.trainer_name} size={44} tone="cocoa" />}
            <div className="text-sm">
              <p className="font-bold">{sub.type === "WITH_TRAINER" ? `Coaching with ${sub.trainer_name}` : "Tools only (no trainer)"}</p>
              <p className="text-muted">
                {money(sub.price_monthly, settings.currency)} / month · since {fmtDate(sub.started_at)} · renews {fmtDate(sub.current_period_end)}
              </p>
            </div>
          </div>
          <div className="mt-3">
            <ActionButton url="/api/subscriptions/current" method="DELETE" className="btn-danger btn-sm"
              confirm="Cancel your subscription? You will lose access to the tools.">Cancel subscription</ActionButton>
          </div>
        </Card>
      ) : (
        <p className="rounded-2xl bg-alert-soft px-4 py-3 text-sm font-semibold text-alert-dark">You have no active subscription.</p>
      )}

      <Checkout
        trainer={trainer && trainer.id !== sub?.trainer_id ? trainer : null}
        toolsPrice={settings.tools_only_price}
        currency={settings.currency}
        hasActive={Boolean(sub)}
        currentType={sub?.type}
      />
      {!trainer && (
        <p className="text-center text-sm text-muted">
          Want a coach? <Link href="/client/discover" className="link">Find a trainer</Link>
        </p>
      )}

      <Card title="Payment history">
        {history.length ? (
          <ul className="divide-y divide-divider text-sm">
            {history.map((p) => (
              <li key={p.id} className="flex justify-between gap-3 py-2.5">
                <span>
                  {fmtDate(p.period_start, { day: "numeric", month: "short", year: "numeric" })} - {fmtDate(p.period_end, { day: "numeric", month: "short" })}
                  <span className="block text-xs text-muted">{p.trainer_name ?? "Tools only"}</span>
                </span>
                <b className="shrink-0 tabular-nums">{money(p.amount, settings.currency)}</b>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-muted">No payments yet.</p>}
      </Card>
    </div>
  );
}
