"use client";

import { useState } from "react";
import { api, useAction, ErrorText } from "@/components/api";
import { Icon } from "@/components/icons";

// The admin's decision on a report (ticket)
export default function ModerationActions({ reportId, status, targetType, ownerName }) {
  const [note, setNote] = useState("");
  const { run, busy, error } = useAction();
  const act = (action, confirmText) => {
    if (confirmText && !window.confirm(confirmText)) return;
    run(() => api(`/api/admin/user-reports/${reportId}`, { method: "PUT", body: { action, note } }));
  };

  return (
    <div className="grid content-start gap-2 rounded-[18px] bg-surface-sunk p-3">
      <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={1000}
        placeholder="Note for the reporter (optional)" aria-label="Note for the reporter" className="input text-sm" />
      {status === "open" && (
        <button className="btn-secondary btn-sm" disabled={busy} onClick={() => act("start_review")}><Icon name="search" size={15} />Start review</button>
      )}
      {targetType !== "user" && (
        <button className="btn-secondary btn-sm text-alert-dark" disabled={busy} onClick={() => act("hide_content", "Hide this content for everybody?")}>
          <Icon name="close" size={15} />Hide content
        </button>
      )}
      <button className="btn-danger btn-sm" disabled={busy}
        onClick={() => act("deactivate_user", `Deactivate the account of ${ownerName}? They will be logged out.`)}>
        <Icon name="lock" size={15} />Deactivate {ownerName}
      </button>
      <button className="btn-secondary btn-sm" disabled={busy} onClick={() => act("resolve_no_action")}><Icon name="check" size={15} />Resolve, no action</button>
      <button className="btn-secondary btn-sm" disabled={busy} onClick={() => act("dismiss")}>Dismiss</button>
      <ErrorText error={error} />
    </div>
  );
}
