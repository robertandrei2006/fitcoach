"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { api, useAction, ErrorText } from "@/components/api";

export default function DuplicateWorkout({ workoutId }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  // busy disables "Copy" while the request runs, so a double click cannot create two copies.
  // busy turns false as soon as the request ends, but router.push still loads the new page, so
  // "done" keeps the buttons disabled until we leave. The ref also blocks a second submit fired
  // before React re-renders the disabled button.
  const { run, busy, error } = useAction();
  const [done, setDone] = useState(false);
  const sending = useRef(false);
  const locked = busy || done;
  // When this page is left (unmounted, or hidden and kept by the router), the lock is reset, so coming
  // back with Back never shows a stuck "Copying…".
  useEffect(() => () => {
    sending.current = false;
    setDone(false);
    setOpen(false);
  }, []);
  if (!open) return <button type="button" className="btn-secondary" onClick={() => setOpen(true)}>Duplicate</button>;
  return (
    <form className="flex flex-wrap items-center gap-2" onSubmit={async (e) => {
      e.preventDefault();
      if (sending.current) return;
      sending.current = true;
      const scheduled_date = new FormData(e.currentTarget).get("d");
      const res = await run(() => api(`/api/workouts/${workoutId}/duplicate`, { method: "POST", body: { scheduled_date } }), { refresh: false });
      if (res) {
        setDone(true);
        router.push(`/trainer/workouts/${res.id}`);
      } else {
        sending.current = false; // failed: allow another try
      }
    }}>
      <input name="d" type="date" required className="input w-44" aria-label="New date" />
      <button className="btn-dark" disabled={locked}>{locked ? "Copying…" : "Copy"}</button>
      <button type="button" className="btn-secondary" disabled={locked} onClick={() => setOpen(false)}>Cancel</button>
      <ErrorText error={error} />
    </form>
  );
}
