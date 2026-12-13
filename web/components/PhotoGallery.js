"use client";

import { useState } from "react";
import { api, useAction } from "@/components/api";
import { fmtDate } from "@/lib/format";
import Modal from "@/components/Modal";

// Check-ins (newest first), each with its photos; tap a photo to enlarge it.
export default function PhotoGallery({ checkins, canDelete = false }) {
  const [open, setOpen] = useState(null);
  const { run, busy } = useAction();

  return (
    <div className="grid gap-4">
      {checkins.map((c) => (
        <div key={c.id}>
          <div className="mb-1 flex items-center justify-between gap-2 text-xs">
            <span className="kicker">
              {fmtDate(c.day)}{c.weight_kg ? ` · ${c.weight_kg} kg` : ""}
            </span>
            {canDelete && (
              <button type="button" className="inline-flex min-h-11 items-center px-1 text-[13px] font-semibold text-alert-dark enabled:hover:underline" disabled={busy}
                onClick={() => window.confirm("Delete this check-in and its photos?") &&
                  run(() => api(`/api/checkins/${c.id}`, { method: "DELETE" }))}>
                Delete
              </button>
            )}
          </div>
          {c.note && <p className="mb-2 text-sm text-text-body">“{c.note}”</p>}
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-8">
            {c.photos.map((p) => (
              <button key={p.id} type="button" onClick={() => setOpen({ ...p, day: c.day })} className="relative overflow-hidden rounded-2xl bg-track">
                <img src={`/api/files/checkins/${p.id}`} alt={`${p.pose} check-in`} loading="lazy" width={300} height={400} className="aspect-[3/4] w-full object-cover" />
                <span className="absolute bottom-1.5 left-1.5 rounded-full bg-surface px-2 py-0.5 text-[11px] font-bold text-text capitalize">{p.pose}</span>
              </button>
            ))}
          </div>
        </div>
      ))}

      {open && (
        <Modal label={`Check-in photo, ${open.pose}, ${fmtDate(open.day)}`} onClose={() => setOpen(null)}
          backdrop="backdrop:bg-black/80" className="m-auto max-w-[calc(100%-2rem)] sm:max-w-md">
          <div>
            <img src={`/api/files/checkins/${open.id}`} alt={`${open.pose} check-in`} className="max-h-[75vh] rounded-2xl" />
            <div className="mt-2 flex items-center justify-between rounded-2xl bg-surface px-3 py-1 text-sm text-text">
              <span>{fmtDate(open.day)} · {open.pose}</span>
              <button type="button" className="btn-secondary btn-sm" onClick={() => setOpen(null)}>Close</button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
