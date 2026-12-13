"use client";

import { useState } from "react";
import { api, useAction, ErrorText } from "@/components/api";
import { fmtDate } from "@/lib/format";

export default function WeightRow({ w }) {
  const [editing, setEditing] = useState(false);
  const { run, busy, error } = useAction();

  async function save(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget).entries());
    if (await run(() => api(`/api/weights/${w.id}`, { method: "PUT", body: data }))) setEditing(false);
  }

  if (!editing) {
    return (
      <li className="flex items-center justify-between gap-3 py-1 text-sm">
        <span className="min-w-0">{fmtDate(w.log_date)}{w.note && <span className="text-muted"> · {w.note}</span>}</span>
        <span className="flex shrink-0 items-center gap-1">
          <b className="tabular-nums">{w.weight_kg} kg</b>
          <button type="button" className="inline-flex min-h-11 items-center px-2 text-[13px] font-semibold text-link hover:underline" onClick={() => setEditing(true)}>Edit</button>
        </span>
      </li>
    );
  }
  return (
    <li className="py-2">
      <form onSubmit={save} className="flex flex-wrap gap-2 rounded-2xl bg-bg-header p-3">
        <input name="log_date" type="date" defaultValue={w.log_date} required className="input w-40" aria-label="Date" />
        <input name="weight_kg" type="number" step="0.1" defaultValue={w.weight_kg} required className="input w-24" aria-label="Weight (kg)" />
        <input name="note" defaultValue={w.note ?? ""} placeholder="Note" aria-label="Note" maxLength={200} className="input w-40 flex-1" />
        <button className="btn-primary btn-sm" disabled={busy}>Save</button>
        <button type="button" className="btn-danger btn-sm" disabled={busy}
          onClick={() => window.confirm(`Delete the weigh-in of ${fmtDate(w.log_date)}?`) &&
            run(() => api(`/api/weights/${w.id}`, { method: "DELETE" }))}>Delete</button>
        <button type="button" className="btn-secondary btn-sm" onClick={() => setEditing(false)}>Cancel</button>
      </form>
      <ErrorText error={error} />
    </li>
  );
}
