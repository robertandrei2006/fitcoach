import { requirePageUser } from "@/lib/auth";
import { listReports } from "@/lib/moderation";
import { fmtDateTime } from "@/lib/format";
import { PageHeader, Badge, Empty, Stars } from "@/components/ui";
import ModerationActions from "@/components/admin/ModerationActions";
import { SegmentedControl } from "@/components/controls";

export const metadata = { title: "Moderation" };

const TABS = [["open", "Open"], ["resolved", "Resolved"], ["dismissed", "Dismissed"], ["all", "All"]];
const STATUS_TONE = { open: "amber", in_review: "blue", resolved: "green", dismissed: "gray" };
const TARGET_LABEL = { user: "Account", review: "Review", transformation: "Transformation", message: "Chat message" };

// What was reported, shown to the admin
function TargetPreview({ r }) {
  switch (r.target_type) {
    case "user":
      return <p>Account of <b>{r.reported_user_name}</b> ({r.owner_email})</p>;
    case "review":
      return (
        <div>
          <p>Review by <b>{r.owner_name}</b> on {r.review_trainer}</p>
          <Stars value={r.review_rating} count={1} />
          <p className="mt-1 rounded-xl bg-surface-sunk p-3 italic wrap-anywhere">“{r.review_comment}”</p>
        </div>
      );
    case "transformation":
      return (
        <div>
          <p>Transformation “{r.transformation_title}” by <b>{r.owner_name}</b></p>
          <div className="mt-1 grid max-w-xs grid-cols-2 gap-1">
            <img src={`/api/files/transformations/${r.transformation_id}/before`} alt="Before" width={300} height={400} loading="lazy" className="aspect-[3/4] w-full rounded-xl bg-track object-cover" />
            <img src={`/api/files/transformations/${r.transformation_id}/after`} alt="After" width={300} height={400} loading="lazy" className="aspect-[3/4] w-full rounded-xl bg-track object-cover" />
          </div>
        </div>
      );
    default:
      return (
        <div>
          <p>Chat message from <b>{r.owner_name}</b></p>
          <p className="mt-1 rounded-xl bg-surface-sunk p-3 italic wrap-anywhere">{r.message_checkin ? "(check-in) " : ""}“{r.message_body ?? ""}”</p>
        </div>
      );
  }
}

export default async function ModerationPage({ searchParams }) {
  await requirePageUser(["admin"]);
  const requested = (await searchParams).status;
  const tab = TABS.some(([k]) => k === requested) ? requested : "open";
  const reports = await listReports(tab);

  return (
    <div className="grid grid-cols-1 gap-4">
      <PageHeader title="Moderation" subtitle="Reports sent by users, handled like tickets" />
      <SegmentedControl label="Report status" value={tab} size="sm" className="max-w-full justify-self-start overflow-x-auto"
        items={TABS.map(([k, label]) => ({ value: k, label, href: `/admin/moderation?status=${k}` }))} />
      {reports.length === 0 && <Empty>No reports here.</Empty>}
      {reports.map((r) => (
        <article key={r.id} className="card card-main grid gap-4 lg:grid-cols-[1fr_20rem]">
          <div className="grid gap-2 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold tabular-nums">#{r.id}</span>
              <Badge tone={STATUS_TONE[r.status]}>{r.status.replace("_", " ")}</Badge>
              <Badge tone="violet">{TARGET_LABEL[r.target_type]}</Badge>
              <Badge tone="red">{r.reason}</Badge>
              {r.open_on_target > 1 && <Badge tone="amber">{r.open_on_target} open reports on this</Badge>}
              {r.content_hidden_at && <Badge>content hidden</Badge>}
              {r.owner_active === false && <Badge>account deactivated</Badge>}
            </div>
            <p className="text-xs text-muted">Reported by {r.reporter_name} ({r.reporter_email}) · {fmtDateTime(r.created_at)}</p>
            {r.details && <p className="wrap-anywhere">“{r.details}”</p>}
            <TargetPreview r={r} />
            {r.handled_at && (
              <p className="text-xs text-muted">
                Closed by {r.handled_by_name ?? "-"} · {fmtDateTime(r.handled_at)}{r.resolution && ` · ${r.resolution.replace("_", " ")}`}
                {r.admin_note && <> · “{r.admin_note}”</>}
              </p>
            )}
            {r.status === "in_review" && <p className="text-xs font-semibold text-link">In review by {r.handled_by_name}{r.admin_note && ` · “${r.admin_note}”`}</p>}
          </div>
          {(r.status === "open" || r.status === "in_review") && (
            <ModerationActions reportId={r.id} status={r.status} targetType={r.target_type} ownerName={r.owner_name} />
          )}
        </article>
      ))}
    </div>
  );
}
