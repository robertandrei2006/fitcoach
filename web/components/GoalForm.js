"use client";

import { useId, useState } from "react";
import { api, useAction, ErrorText, formToObject } from "@/components/api";
import { Icon } from "@/components/icons";
import { fmtDate, todayIso } from "@/lib/format";

// Within this many kcal the macros "add up" to the calorie goal (DESIGN.md rule)
const TOLERANCE = 10;

const FIELDS = [
  ["kcal", "Calories", "kcal", null],
  ["protein_g", "Protein", "g", "bg-protein"],
  ["carbs_g", "Carbs", "g", "bg-carbs"],
  ["fat_g", "Fat", "g", "bg-fat"],
];

// Set a calorie / macro goal (trainer for a client, or a TOOLS_ONLY client for himself).
// Numbers are typed directly. 4·protein + 4·carbs + 9·fat must match the calories: the form
// says "Adds up to N kcal" or shows a warning. "Split 30/40/30" fills the macros from the calories.
export default function GoalForm({ clientId, goals = [] }) {
  const { run, busy, error } = useAction();
  const id = useId();
  const latest = goals[0];
  const [v, setV] = useState({
    kcal: latest?.kcal ?? 2000, protein_g: latest?.protein_g ?? 150, carbs_g: latest?.carbs_g ?? 200, fat_g: latest?.fat_g ?? 67,
  });
  const set = (k) => (e) => setV({ ...v, [k]: e.target.value });
  const fromKcal = () => {
    const k = Number(v.kcal);
    setV({ ...v, protein_g: Math.round((k * 0.3) / 4), carbs_g: Math.round((k * 0.4) / 4), fat_g: Math.round((k * 0.3) / 9) });
  };
  const macroKcal = Math.round(Number(v.protein_g) * 4 + Number(v.carbs_g) * 4 + Number(v.fat_g) * 9);
  const diff = macroKcal - Number(v.kcal);
  const ok = Math.abs(diff) <= TOLERANCE;

  async function onSubmit(e) {
    e.preventDefault();
    await run(() => api("/api/goals", { method: "POST", body: { ...formToObject(e.currentTarget), client_id: clientId } }));
  }

  return (
    <div className="grid gap-4">
      <form onSubmit={onSubmit} className="grid gap-3">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {FIELDS.map(([k, label, unit, dot]) => (
            <div key={k}>
              <label className="label flex items-center gap-1.5" htmlFor={`${id}-${k}`}>
                {dot && <span className={`size-2 rounded-full ${dot}`} aria-hidden="true" />}{label}
              </label>
              <div className="relative">
                <input id={`${id}-${k}`} name={k} type="number" min={0} value={v[k]} onChange={set(k)} required
                  inputMode="numeric" className="input pr-12 font-bold tabular-nums" />
                <span className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-[13px] text-muted">{unit}</span>
              </div>
            </div>
          ))}
        </div>

        <div role="status" className={`flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl px-3.5 py-2.5 text-sm font-semibold ${ok ? "bg-sage-soft text-sage" : "bg-alert-soft text-alert-dark"}`}>
          <Icon name={ok ? "check" : "alert"} size={18} />
          <span className="flex-1">
            {ok
              ? `Adds up to ${macroKcal} kcal`
              : `Macros add up to ${macroKcal} kcal, ${Math.abs(diff)} kcal ${diff > 0 ? "more" : "less"} than the goal`}
          </span>
          <button type="button" onClick={fromKcal} className="-my-2 inline-flex min-h-11 items-center font-bold underline underline-offset-2">
            Split 30/40/30
          </button>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-40 flex-1">
            <label className="label" htmlFor={`${id}-from`}>Starts on</label>
            <input id={`${id}-from`} name="valid_from" type="date" required defaultValue={todayIso()} className="input" />
          </div>
          <button className="btn-primary flex-1" disabled={busy}>{busy ? "Saving…" : "Save goal"}</button>
        </div>
      </form>
      <ErrorText error={error} />
      {goals.length > 0 && (
        <div>
          <p className="kicker mb-1">History</p>
          <ul className="divide-y divide-divider text-sm">
            {goals.map((g) => (
              <li key={g.id} className="flex items-center justify-between gap-3 py-2">
                <span className="min-w-0">
                  From <b>{fmtDate(g.valid_from)}</b>: <span className="tabular-nums">{g.kcal} kcal · P {g.protein_g} · C {g.carbs_g} · F {g.fat_g}</span>
                  <span className="block text-xs text-muted">set by {g.set_by_name ?? "-"}</span>
                </span>
                <button type="button" className="inline-flex min-h-11 shrink-0 items-center px-1 text-[13px] font-semibold text-alert-dark enabled:hover:underline" disabled={busy}
                  onClick={() => window.confirm("Delete this goal?") && run(() => api(`/api/goals/${g.id}`, { method: "DELETE" }))}>
                  Delete
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
