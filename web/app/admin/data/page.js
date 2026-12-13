import Link from "next/link";
import { requirePageUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { TABLES, GROUPS } from "@/lib/admin-tables";
import { Card, PageHeader } from "@/components/ui";

export const metadata = { title: "Data" };

export default async function DataIndex() {
  await requirePageUser(["admin"]);
  // Approximate row counts from the statistics collector (fast, no full scans)
  const counts = await query("SELECT relname AS name, n_live_tup::int AS n FROM pg_stat_user_tables");
  const byName = Object.fromEntries(counts.map((c) => [c.name, c.n]));
  return (
    <div className="grid grid-cols-1 gap-4">
      <PageHeader title="Data" subtitle="Create, read, update and delete rows in every table" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {GROUPS.map((g) => (
          <Card key={g} title={g}>
            <ul className="divide-y divide-divider">
              {Object.entries(TABLES).filter(([, t]) => t.group === g).map(([name]) => (
                <li key={name}>
                  <Link href={`/admin/data/${name}`} className="flex min-h-11 items-center justify-between py-2 text-sm hover:text-link">
                    <code>{name}</code><span className="text-muted">~{byName[name] ?? 0} rows</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
    </div>
  );
}
