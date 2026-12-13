"use client";

import { useEffect, useRef, useState } from "react";
import { api, ErrorText } from "@/components/api";
import { Icon } from "@/components/icons";

const REASONS = [
  ["spam", "Spam or advertising"],
  ["inappropriate", "Inappropriate content"],
  ["harassment", "Harassment or abuse"],
  ["fake", "Fake profile or fake results"],
  ["other", "Something else"],
];

// "Report" link (flag icon) that opens a small form. Sends a ticket to the admins.
// targetType: user | review | transformation | message
export default function ReportButton({ targetType, targetId, label = "Report", className = "" }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  // The form disappears after "Send report" or "Cancel", together with the focused button. Focus then
  // moves to the "Reported" message or back to the Report button instead of falling back to <body>.
  const statusRef = useRef(null);
  const buttonRef = useRef(null);
  const returnFocus = useRef(false);
  useEffect(() => {
    if (!returnFocus.current || open) return;
    returnFocus.current = false;
    (done ? statusRef : buttonRef).current?.focus();
  }, [open, done]);

  async function onSubmit(e) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      await api("/api/user-reports", {
        method: "POST",
        body: { target_type: targetType, target_id: targetId, reason: fd.get("reason"), details: fd.get("details") },
      });
      returnFocus.current = true;
      setDone(true);
      setOpen(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  // The live region is always rendered in the same place (hidden while empty) and only its text changes:
  // screen readers announce changes inside an existing region, not a region inserted with its text in it.
  return (
    <>
      {done ? null : !open ? (
        // 44 px tall touch target, pulled back with negative margins so it does not stretch the line
        <button ref={buttonRef} type="button" onClick={() => setOpen(true)}
          className={`-my-3 inline-flex min-h-11 items-center gap-1 px-1 text-xs font-semibold ${className || "text-muted hover:text-alert-dark"}`}>
          <Icon name="flag" size={13} /> {label}
        </button>
      ) : (
        <form onSubmit={onSubmit} className="mt-2 grid w-full max-w-sm gap-2 rounded-2xl border border-border bg-surface p-3 text-left text-sm text-text">
          <p className="font-bold text-alert-dark">Report to the moderators</p>
          <select name="reason" className="input" defaultValue="spam" aria-label="Reason">
            {REASONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          <textarea name="details" rows={2} maxLength={1000} placeholder="What happened? (optional)" aria-label="Details" className="input" />
          <div className="flex gap-2">
            <button className="btn-danger btn-sm" disabled={busy}>{busy ? "Sending…" : "Send report"}</button>
            <button type="button" className="btn-secondary btn-sm" onClick={() => { returnFocus.current = true; setOpen(false); }}>Cancel</button>
          </div>
          <ErrorText error={error} />
        </form>
      )}
      {/* tabIndex -1: it can receive focus from code (after sending), but is not a Tab stop */}
      <span ref={statusRef} tabIndex={-1} role="status" className={done ? `text-xs font-semibold ${className || "text-muted"}` : "sr-only"}>
        {done ? "Reported, thank you" : ""}
      </span>
    </>
  );
}
