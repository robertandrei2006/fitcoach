"use client";

import { useState } from "react";
import { api, useAction, ErrorText } from "@/components/api";
import { MEALS, MEAL_LABELS } from "@/lib/format";
import { Icon } from "@/components/icons";

// One diary row; tap it to change the grams / meal or delete it
export default function DiaryEntry({ entry }) {
  const [editing, setEditing] = useState(false);
  const { run, busy, error } = useAction();

  async function save(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget).entries());
    const ok = await run(() => api(`/api/food-logs/${entry.id}`, { method: "PUT", body: data }));
    if (ok) setEditing(false);
  }

  return (
    <li className="py-1" data-enter="">
      <button type="button" onClick={() => setEditing(!editing)} aria-expanded={editing}
        className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl py-1.5 text-left">
        <span className="min-w-0">
          <span className="block text-[15px] font-semibold wrap-anywhere">{entry.name}</span>
          <span className="block text-xs text-muted tabular-nums">
            {entry.is_quick ? "Quick add" : `${entry.grams} g`} · P {entry.protein} · C {entry.carbs} · F {entry.fat}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-1 text-[15px] font-bold tabular-nums">
          {entry.kcal}
          <Icon name="chevronDown" size={16} className={`text-muted transition ${editing ? "rotate-180" : ""}`} />
        </span>
      </button>
      {editing && (
        <form onSubmit={save} className="mb-2 mt-1 flex flex-wrap gap-2 rounded-2xl bg-bg-header p-3">
          {entry.is_quick ? (
            <>
              <input name="quick_name" defaultValue={entry.name === "Quick add" ? "" : entry.name} placeholder="Name" aria-label="Name" maxLength={60} className="input w-full" />
              <input name="quick_kcal" type="number" min="0" defaultValue={entry.kcal} required className="input w-20 px-2" aria-label="kcal" inputMode="numeric" />
              <input name="quick_protein" type="number" step="0.1" min="0" defaultValue={entry.protein} className="input w-16 px-2" aria-label="Protein" />
              <input name="quick_carbs" type="number" step="0.1" min="0" defaultValue={entry.carbs} className="input w-16 px-2" aria-label="Carbs" />
              <input name="quick_fat" type="number" step="0.1" min="0" defaultValue={entry.fat} className="input w-16 px-2" aria-label="Fat" />
            </>
          ) : (
            <input name="grams" type="number" step="0.1" min="0.1" defaultValue={entry.grams} className="input w-24" inputMode="decimal" aria-label="Grams" />
          )}
          <select name="meal_type" defaultValue={entry.meal_type} className="input w-32" aria-label="Meal">
            {MEALS.map((m) => <option key={m} value={m}>{MEAL_LABELS[m]}</option>)}
          </select>
          <button className="btn-primary btn-sm" disabled={busy}>Save</button>
          <button type="button" className="btn-danger btn-sm" disabled={busy}
            onClick={() => window.confirm(`Delete ${entry.name} from your diary?`) &&
              run(() => api(`/api/food-logs/${entry.id}`, { method: "DELETE" }))}>
            Delete
          </button>
          <ErrorText error={error} />
        </form>
      )}
    </li>
  );
}
