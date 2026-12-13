"use client";

import { api, useAction, ErrorText } from "@/components/api";

// Log today's weight (a second entry on the same day replaces the first)
export default function WeightQuickAdd({ defaultWeight, withDate = false }) {
  const { run, busy, error } = useAction();

  async function onSubmit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form).entries());
    const ok = await run(() => api("/api/weights", { method: "POST", body: data }));
    if (ok) form.reset();
  }

  return (
    <form onSubmit={onSubmit}>
      <div className="flex gap-2">
        <input name="weight_kg" type="number" step="0.1" min="30" max="300" required inputMode="decimal"
          placeholder={defaultWeight ? String(defaultWeight) : "kg"} className="input min-w-0 flex-1" aria-label="Weight in kg" />
        {withDate && <input name="log_date" type="date" className="input min-w-0 flex-1" aria-label="Date" />}
        <button className="btn-primary shrink-0" disabled={busy}>Save{busy && "…"}</button>
      </div>
      <ErrorText error={error} />
    </form>
  );
}
