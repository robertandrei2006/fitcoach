import Link from "next/link";
import { requirePageUser } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import { getSettings } from "@/lib/access";
import { openReportsCount } from "@/lib/moderation";
import { today } from "@/lib/validate";
import { money, fmtDate } from "@/lib/format";
import { Card, PageHeader, Stat, Badge } from "@/components/ui";
import { Icon } from "@/components/icons";
import SettingsForm from "@/components/admin/SettingsForm";
import { ActionButton } from "@/components/api";

export const metadata = { title: "Admin" };

export default async function AdminDashboard() {
  await requirePageUser(["admin"]);
  const day = today();
  const [settings, users, subs, month, due, pendingFoods, openReports] = await Promise.all([
    getSettings(),
    query(`SELECT r.name AS role, count(u.id)::int AS n, count(u.id) FILTER (WHERE u.is_active)::int AS active
           FROM roles r LEFT JOIN users u ON u.role_id = r.id GROUP BY r.name ORDER BY r.name`),
    query(`SELECT type, count(*)::int AS n, sum(price_monthly) AS mrr FROM subscriptions WHERE status = 'active' GROUP BY type`),
    queryOne(`SELECT COALESCE(sum(amount), 0) AS gross, COALESCE(sum(platform_fee_amount), 0) AS fees, count(*)::int AS n
              FROM payments WHERE paid_at >= date_trunc('month', $1::date)`, [day]),
    queryOne(`SELECT count(*)::int AS n FROM subscriptions WHERE status = 'active' AND current_period_end <= $1`, [day]),
    query(`SELECT f.id, f.name, f.brand, f.kcal_100g, f.protein_100g, f.carbs_100g, f.fat_100g, f.created_at, u.full_name AS author
           FROM foods f LEFT JOIN users u ON u.id = f.created_by
           WHERE NOT f.is_verified AND f.is_active ORDER BY f.created_at DESC LIMIT 10`),
    openReportsCount(),
  ]);
  const c = settings.currency;
  const byRole = Object.fromEntries(users.map((u) => [u.role, u]));
  const mrr = subs.reduce((s, x) => s + x.mrr, 0);

  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader kicker="Admin" title="Platform dashboard" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Clients" value={byRole.client?.n ?? 0} hint={`${byRole.client?.active ?? 0} active accounts`} />
        <Stat label="Trainers" value={byRole.trainer?.n ?? 0} hint={`${byRole.trainer?.active ?? 0} active accounts`} />
        <Stat label="Active subscriptions" value={subs.reduce((s, x) => s + x.n, 0)}
          hint={subs.map((s) => `${s.n} ${s.type === "TOOLS_ONLY" ? "tools-only" : "with trainer"}`).join(" · ")} />
        <Stat label="Monthly recurring revenue" value={money(mrr, c)} tone="hero" />
        <Stat label="Paid this month" value={money(month.gross, c)} hint={`${month.n} payments`} />
        <Stat label="Platform fees this month" value={money(month.fees, c)} tone="good" />
        <Stat label="Subscriptions due for billing" value={due.n} tone={due.n ? "warn" : "default"} />
        <Stat label="Foods waiting for review" value={pendingFoods.length} tone={pendingFoods.length ? "warn" : "default"} />
      </div>

      {openReports > 0 && (
        <Link href="/admin/moderation" className="card flex items-center gap-3 border border-alert/40 bg-alert-soft">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface text-alert-dark"><Icon name="flag" size={20} /></span>
          <span className="flex-1 text-sm font-bold text-text">{openReports} open report{openReports > 1 ? "s" : ""} waiting in the moderation queue</span>
          <Icon name="chevronRight" size={20} className="text-muted" />
        </Link>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title="Platform settings"><SettingsForm settings={settings} /></Card>
        <Card title="Monthly billing (simulated)">
          <p className="mb-3 text-sm text-text-body">
            Charges every active subscription whose period ended: one payment per month, with the commission computed by
            the <code>payments_split</code> trigger.
          </p>
          <ActionButton url="/api/admin/billing" className="btn-primary" confirm="Run the billing cycle now?">Run billing cycle</ActionButton>
        </Card>
      </div>

      <Card title="Foods added by users (not verified)" action={<Link href="/admin/data/foods" className="link -my-3 inline-flex min-h-11 items-center text-sm">All foods</Link>}>
        {pendingFoods.length ? (
          <div className="overflow-x-auto">
            <table className="table">
              <thead><tr><th>Food</th><th>per 100 g</th><th>Added by</th><th /></tr></thead>
              <tbody>
                {pendingFoods.map((f) => (
                  <tr key={f.id}>
                    <td>{f.name}{f.brand && <span className="text-muted"> · {f.brand}</span>}</td>
                    <td>{f.kcal_100g} kcal · P {f.protein_100g} · C {f.carbs_100g} · F {f.fat_100g}</td>
                    <td>{f.author ?? "-"}<span className="block text-xs text-muted">{fmtDate(f.created_at)}</span></td>
                    <td><div className="flex flex-wrap gap-1.5">
                      <ActionButton url={`/api/foods/${f.id}`} method="PUT" body={{ is_verified: true }} className="btn-dark btn-sm">Verify</ActionButton>
                      <ActionButton url={`/api/foods/${f.id}`} method="PUT" body={{ is_active: false }} className="btn-secondary btn-sm">Hide</ActionButton>
                      <ActionButton url={`/api/foods/${f.id}`} method="DELETE" confirm={`Delete ${f.name}?`} className="btn-secondary btn-sm text-alert-dark">Delete</ActionButton>
                    </div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="flex items-center gap-2 text-sm text-muted"><Badge tone="green">All clear</Badge> No foods to review.</p>}
      </Card>
    </div>
  );
}
