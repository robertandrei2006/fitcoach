import { requirePageUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { REPORTS } from "@/lib/reports";
import { Card, PageHeader } from "@/components/ui";
import ExportButtons from "@/components/ExportButtons";

export const metadata = { title: "Reports" };

export default async function ReportsPage() {
  await requirePageUser(["admin"]);
  const [clients, trainers] = await Promise.all([
    query(`SELECT u.id, u.full_name FROM subscriptions s JOIN users u ON u.id = s.client_id
           WHERE s.status = 'active' ORDER BY u.full_name`),
    query("SELECT u.id, u.full_name FROM trainer_profiles t JOIN users u ON u.id = t.user_id ORDER BY u.full_name"),
  ]);
  const simple = ["platform-revenue", "trainer-leaderboard", "food-usage"];

  return (
    <div className="grid grid-cols-1 gap-4">
      <PageHeader title="Reports" subtitle="Generated from the database, downloadable as PDF, Excel or CSV" />
      {simple.map((name) => (
        <Card key={name} title={REPORTS[name].title}>
          <ExportButtons report={name} />
        </Card>
      ))}
      <Card title={REPORTS["trainer-earnings"].title}>
        <ul className="divide-y divide-divider">
          {trainers.map((t) => (
            <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
              {t.full_name}<ExportButtons report="trainer-earnings" params={{ trainer_id: t.id }} />
            </li>
          ))}
        </ul>
      </Card>
      <Card title={REPORTS["client-progress"].title}>
        <ul className="divide-y divide-divider">
          {clients.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
              {c.full_name}<ExportButtons report="client-progress" params={{ client_id: c.id }} />
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
