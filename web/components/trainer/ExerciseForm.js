"use client";

import { api, useAction, ErrorText, formToObject } from "@/components/api";
import { MUSCLE_GROUPS } from "@/lib/format";

export default function ExerciseForm() {
  const { run, busy, error } = useAction();
  async function onSubmit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    if (await run(() => api("/api/exercises", { method: "POST", body: formToObject(form) }))) form.reset();
  }
  return (
    <form onSubmit={onSubmit} className="grid gap-2 sm:grid-cols-4">
      <input name="name" required maxLength={100} placeholder="Exercise name" aria-label="Exercise name" className="input sm:col-span-2" />
      <select name="muscle_group" className="input" aria-label="Muscle group">
        {MUSCLE_GROUPS.map((g) => <option key={g} value={g}>{g[0].toUpperCase() + g.slice(1)}</option>)}
      </select>
      <input name="equipment" maxLength={30} placeholder="Equipment (e.g. dumbbell)" aria-label="Equipment" className="input" />
      <button className="btn-dark sm:col-span-4 sm:justify-self-end" disabled={busy}>{busy ? "Adding…" : "Add exercise"}</button>
      <div className="sm:col-span-4"><ErrorText error={error} /></div>
    </form>
  );
}
