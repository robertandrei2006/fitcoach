import { requirePageUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { getTrainerEarnings } from "@/lib/data";
import { getSettings } from "@/lib/access";
import { money, fmtDate } from "@/lib/format";
import { Card, PageHeader, StatTile, Empty } from "@/components/ui";
import { MonthBars } from "@/components/charts";
import ExportButtons from "@/components/ExportButtons";

export const metadata = { title: "Earnings" };

const monthName = (ym, opts = { month: "short" }) => fmtDate(`${ym}-15`, opts);
const whole = (v) => Math.round(Number(v ?? 0)).toLocaleString("en-US");
// up to 2 decimals (144 or 152.5), for single payments
const amount = (v) => Number(v ?? 0).toLocaleString("en-US", { maximumFractionDigits: 2 });

export default async function EarningsPage() {
  const user = await requirePageUser(["trainer"]);
  const settings = await getSettings();
  const [{ months, nowMonth, current }, payments] = await Promise.all([
    getTrainerEarnings(user.id),
    query(
      `SELECT p.id, p.paid_at, p.amount, p.platform_fee_pct, p.platform_fee_amount, p.trainer_amount, u.full_name AS client
       FROM payments p JOIN subscriptions s ON s.id = p.subscription_id JOIN users u ON u.id = s.client_id
       WHERE s.trainer_id = $1
       ORDER BY p.paid_at DESC LIMIT 50`,
      [user.id]
    ),
  ]);
  const total = months.reduce((s, m) => s + m.net, 0);
  const thisMonth = current?.net ?? 0;
  // all payments, from the monthly totals (the "Latest payments" list below stops at 50)
  const paymentCount = months.reduce((s, m) => s + m.payments, 0);
  const c = settings.currency;
  const chart = months.slice(0, 6).reverse().map((m) => ({ key: m.month, label: monthName(m.month), value: m.net, text: whole(m.net) }));

  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader kicker="All amounts net, after the platform fee" title="Earnings"
        subtitle={`Current platform commission: ${settings.commission_pct}%`}
        action={<ExportButtons report="trainer-earnings" />} />

      <div className="grid gap-3 sm:grid-cols-3 md:gap-4">
        <StatTile size="lg" tone="hero" label="Total earned" value={whole(total)} unit={c}
          hint={months.length ? `since ${monthName(months.at(-1).month, { month: "long", year: "numeric" })}` : "No payments yet"} />
        <StatTile size="lg" label="This month" value={whole(thisMonth)} unit={c}
          hint={`${current?.payments ?? 0} payment${current?.payments === 1 ? "" : "s"} · ${monthName(nowMonth, { month: "long" })}`} />
        <StatTile size="lg" label="Payments" value={paymentCount} hint="received in total" />
      </div>

      {months.length === 0 ? <Empty>No payments yet. They appear here when a client subscribes.</Empty> : (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
          <Card main title="By month" action={<span className="text-[13px] text-muted">last {chart.length} months</span>} className="md:p-6">
            <MonthBars bars={chart} title={`Net earnings per month, in ${c}`} />
            <details className="mt-4">
              <summary className="link inline-flex min-h-11 cursor-pointer items-center text-sm">Table: gross, fee and net per month</summary>
              <div className="overflow-x-auto">
                <table className="table">
                  <thead><tr><th>Month</th><th className="text-right">Payments</th><th className="text-right">Gross</th><th className="text-right">Fee</th><th className="text-right">Net</th></tr></thead>
                  <tbody>
                    {months.map((m) => (
                      <tr key={m.month}><td>{monthName(m.month, { month: "short", year: "numeric" })}</td><td className="text-right">{m.payments}</td>
                        <td className="whitespace-nowrap text-right">{money(m.gross, c)}</td>
                        <td className="whitespace-nowrap text-right text-muted">−{money(m.fees, c)}</td>
                        <td className="whitespace-nowrap text-right font-bold">{money(m.net, c)}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </Card>

          <Card main title="Latest payments" className="md:p-6">
            <div className="overflow-x-auto">
              <table className="table">
                <thead><tr><th>Date</th><th>Client</th><th className="text-right">Paid</th><th className="text-right">Fee</th><th className="text-right">You get</th></tr></thead>
                <tbody>
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td className="whitespace-nowrap text-muted">{fmtDate(p.paid_at, { day: "numeric", month: "short" })}</td>
                      <td className="font-semibold">{p.client}</td>
                      <td className="text-right">{amount(p.amount)}</td>
                      <td className="whitespace-nowrap text-right text-muted">−{amount(p.platform_fee_amount)} <span className="text-xs">({p.platform_fee_pct}%)</span></td>
                      <td className="text-right font-bold">{amount(p.trainer_amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="hint mt-2">Amounts in {c}.</p>
          </Card>
        </div>
      )}
    </div>
  );
}
