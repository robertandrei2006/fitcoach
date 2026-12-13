import { Badge } from "@/components/ui";
import { fmtDate } from "@/lib/format";

const TONE = { open: "amber", in_review: "blue", resolved: "green", dismissed: "gray" };
const RESOLUTION = { content_hidden: "content removed", account_deactivated: "account deactivated", no_action: "no action needed" };

// The reports (tickets) a user sent and what the admin decided
export default function MyReports({ reports }) {
  if (!reports.length) return <p className="py-2 text-sm text-muted">You have not reported anything.</p>;
  return (
    <ul className="divide-y divide-divider text-sm">
      {reports.map((r) => (
        <li key={r.id} className="py-3">
          <div className="flex items-center justify-between gap-2">
            <span className="min-w-0 font-semibold">#{r.id} · {r.target_label} · <span className="font-normal text-muted">{r.reason}</span></span>
            <Badge tone={TONE[r.status]}>{r.status.replace("_", " ")}</Badge>
          </div>
          <p className="mt-0.5 text-xs text-muted">
            Sent {fmtDate(r.created_at)}
            {r.handled_at && ` · closed ${fmtDate(r.handled_at)}`}
            {r.resolution && ` · ${RESOLUTION[r.resolution]}`}
          </p>
          {r.admin_note && r.handled_at && <p className="mt-0.5 text-xs text-text-body">Moderator: “{r.admin_note}”</p>}
        </li>
      ))}
    </ul>
  );
}
