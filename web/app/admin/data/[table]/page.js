import Link from "next/link";
import { Icon } from "@/components/icons";
import { notFound } from "next/navigation";
import { requirePageUser } from "@/lib/auth";
import { TABLES } from "@/lib/admin-tables";
import { listRows, loadRefs, PAGE_SIZE, rowKey } from "@/lib/admin-crud";
import { PageHeader } from "@/components/ui";
import DataTable from "@/components/admin/DataTable";

export async function generateMetadata({ params }) {
  return { title: (await params).table };
}

export default async function TablePage({ params, searchParams }) {
  await requirePageUser(["admin"]);
  const { table } = await params;
  const t = TABLES[table];
  if (!t) notFound();
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const q = sp.q ?? "";

  const [{ rows, total }, refs] = await Promise.all([listRows(table, { page, q }), loadRefs(table)]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const link = (p) => `?${new URLSearchParams({ ...(q ? { q } : {}), page: String(p) })}`;

  return (
    <div className="grid grid-cols-1 gap-4">
      <div>
        <Link href="/admin/data" className="link inline-flex min-h-11 items-center gap-1 text-sm"><Icon name="chevronLeft" size={16} />All tables</Link>
        <PageHeader title={table} subtitle={`${total} rows`} />
        {t.note && <p className="-mt-2 mb-2 rounded-2xl bg-surface-sunk p-3 text-sm text-text-body">{t.note}</p>}
      </div>
      {t.search && (
        <form className="flex gap-2" role="search">
          <input name="q" defaultValue={q} placeholder={`Search ${t.search.join(", ")}`} aria-label={`Search ${t.search.join(", ")}`} className="input max-w-sm" />
          <button className="btn-secondary">Search</button>
        </form>
      )}
      <DataTable
        table={table}
        config={{ pk: t.pk, columns: t.columns, noCreate: Boolean(t.noCreate), noDelete: Boolean(t.noDelete) }}
        rows={rows.map((r) => ({ ...r, __key: rowKey(t, r) }))}
        refs={refs}
      />
      <div className="flex items-center justify-center gap-2 text-sm">
        {page > 1 && <Link href={link(page - 1)} className="btn-secondary btn-sm"><Icon name="chevronLeft" size={16} />Prev</Link>}
        <span className="text-muted tabular-nums">Page {page} / {pages}</span>
        {page < pages && <Link href={link(page + 1)} className="btn-secondary btn-sm">Next<Icon name="chevronRight" size={16} /></Link>}
      </div>
    </div>
  );
}
