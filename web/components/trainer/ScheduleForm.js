"use client";

import { useId } from "react";
import { api, useAction, ErrorText, formToObject } from "@/components/api";
import { fmtDate } from "@/lib/format";

export default function ScheduleForm({ clientId, schedule }) {
  const { run, busy, error } = useAction();
  const id = useId();
  const onSubmit = (e) => {
    e.preventDefault();
    run(() => api("/api/checkin-schedule", { method: "PUT", body: { ...formToObject(e.currentTarget), client_id: clientId } }));
  };
  return (
    <div>
      {schedule ? (
        <p className="mb-3 text-sm text-text-body">
          Photos every <b>{schedule.every_n_days} days</b> · next due <b className={schedule.state === "overdue" ? "text-alert-dark" : ""}>{fmtDate(schedule.next_due)}</b>
          {schedule.state === "overdue" && " (overdue)"}
        </p>
      ) : <p className="mb-3 text-sm text-text-body">No check-in schedule yet.</p>}
      <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-2">
        <div>
          <label className="label" htmlFor={`${id}-every`}>Every N days</label>
          <input id={`${id}-every`} name="every_n_days" type="number" min={1} max={60} defaultValue={schedule?.every_n_days ?? 7} className="input w-28 tabular-nums" required />
        </div>
        <div>
          <label className="label" htmlFor={`${id}-start`}>Starting</label>
          <input id={`${id}-start`} name="start_date" type="date" defaultValue={schedule?.start_date ?? ""} className="input w-44" />
        </div>
        <button className="btn-dark" disabled={busy}>Save schedule</button>
        {schedule && (
          <button type="button" className="btn-secondary text-alert-dark" disabled={busy}
            onClick={() => window.confirm("Remove the check-in schedule for this client?") &&
              run(() => api(`/api/checkin-schedule?client_id=${clientId}`, { method: "DELETE" }))}>
            Remove
          </button>
        )}
      </form>
      <ErrorText error={error} />
    </div>
  );
}
