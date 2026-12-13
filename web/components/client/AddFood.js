"use client";

import { useEffect, useId, useRef, useState } from "react";
import { api, useAction, ErrorText } from "@/components/api";
import { Icon } from "@/components/icons";

// "Add food" panel for one meal: search the shared food list, pick grams, save.
// A food that is missing can be created here (it becomes visible to everybody),
// or the calories / macros can be typed directly with "Quick add".
// compact: only a 44x44 "+" button (when "Copy yesterday" sits next to it)
export default function AddFood({ meal, mealLabel = "", date, recent, compact = false }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [results, setResults] = useState([]);
  const [picked, setPicked] = useState(null);
  const [creating, setCreating] = useState(false);
  const [quick, setQuick] = useState(false);
  const { run, busy, error } = useAction();
  const id = useId();
  // After picking a food (or opening Quick add) the button that had focus is gone, so focus
  // moves to the first field of the new form instead of falling back to <body>
  const gramsRef = useRef(null);
  const quickKcalRef = useRef(null);
  useEffect(() => {
    if (picked) gramsRef.current?.focus();
  }, [picked]);
  useEffect(() => {
    if (quick) quickKcalRef.current?.focus();
  }, [quick]);

  // Search while typing (waits 250 ms after the last key press)
  useEffect(() => {
    if (!open || q.trim().length < 2) return;
    const t = setTimeout(async () => {
      try {
        const data = await api(`/api/foods?q=${encodeURIComponent(q)}`);
        setResults(data.foods);
      } catch {
        setResults([]);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [q, open]);

  function close() {
    setOpen(false);
    setPicked(null);
    setCreating(false);
    setQuick(false);
    setQ("");
    setResults([]);
  }

  async function addEntry(e) {
    e.preventDefault();
    const grams = new FormData(e.currentTarget).get("grams");
    const ok = await run(() =>
      api("/api/food-logs", { method: "POST", body: { food_id: picked.id, grams, meal_type: meal, log_date: date } })
    );
    if (ok) close();
  }

  async function quickAdd(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget).entries());
    const ok = await run(() => api("/api/food-logs", { method: "POST", body: { ...data, meal_type: meal, log_date: date } }));
    if (ok) close();
  }

  async function createFood(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget).entries());
    const res = await run(() => api("/api/foods", { method: "POST", body: data }), { refresh: false });
    if (res) {
      setCreating(false);
      setPicked(res.food);
    }
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} aria-label={compact ? `Add food to ${mealLabel}` : undefined}
        className={compact ? "btn-secondary size-11 shrink-0 rounded-[14px] p-0" : "btn-dashed w-full"}>
        <Icon name="plus" size={20} />{!compact && "Add food"}
      </button>
    );
  }

  const list = q.trim().length >= 2 ? results : recent;

  return (
    <div className="w-full rounded-2xl bg-bg-header p-3">
      {quick ? (
        <form onSubmit={quickAdd} className="grid gap-2">
          <p className="text-sm font-bold">Quick add</p>
          <input name="quick_name" aria-label="Name (optional)" placeholder="Name (optional), e.g. Restaurant lunch" maxLength={60} className="input" />
          <div className="grid grid-cols-4 gap-2">
            {[["quick_kcal", "kcal *", "1", "numeric"], ["quick_protein", "Protein g", "0.1", "decimal"],
              ["quick_carbs", "Carbs g", "0.1", "decimal"], ["quick_fat", "Fat g", "0.1", "decimal"]].map(([name, label, step, mode]) => (
              <div key={name}>
                <label className="label truncate" htmlFor={`${id}-${name}`}>{label}</label>
                <input id={`${id}-${name}`} name={name} type="number" step={step} min="0" required={name === "quick_kcal"}
                  ref={name === "quick_kcal" ? quickKcalRef : undefined}
                  className="input px-2" inputMode={mode} />
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            <button className="btn-primary" disabled={busy}>Add</button>
            <button type="button" className="btn-secondary" onClick={() => setQuick(false)}>Back</button>
          </div>
        </form>
      ) : picked ? (
        <form onSubmit={addEntry} className="grid gap-2">
          <p className="text-sm font-bold">{picked.name}{picked.brand ? ` (${picked.brand})` : ""}</p>
          <p className="text-xs text-muted">
            per 100 g: {picked.kcal_100g} kcal · P {picked.protein_100g} · C {picked.carbs_100g} · F {picked.fat_100g}
          </p>
          <div className="flex gap-2">
            <input ref={gramsRef} name="grams" type="number" step="0.1" min="0.1" defaultValue={picked.serving_g} required
              className="input" inputMode="decimal" aria-label="Grams" />
            <span className="self-center text-sm text-muted">g</span>
            <button className="btn-primary" disabled={busy}>Add</button>
          </div>
          <button type="button" onClick={() => setPicked(null)} className="inline-flex min-h-11 items-center gap-1 self-start text-sm font-semibold text-muted hover:text-text">
            <Icon name="chevronLeft" size={16} /> Back to the list
          </button>
        </form>
      ) : creating ? (
        <form onSubmit={createFood} className="grid gap-2">
          <p className="text-sm font-bold">New food (values per 100 g)</p>
          <input name="name" aria-label="Name" placeholder="Name" required maxLength={100} className="input" defaultValue={q} />
          <input name="brand" aria-label="Brand (optional)" placeholder="Brand (optional)" maxLength={60} className="input" />
          <div className="grid grid-cols-2 gap-2">
            <input name="kcal_100g" type="number" step="0.1" min="0" placeholder="kcal" aria-label="kcal per 100 g" required className="input" />
            <input name="serving_g" type="number" step="0.1" min="1" placeholder="Serving g" aria-label="Serving size (g)" className="input" />
            <input name="protein_100g" type="number" step="0.1" min="0" placeholder="Protein g" aria-label="Protein per 100 g (g)" required className="input" />
            <input name="carbs_100g" type="number" step="0.1" min="0" placeholder="Carbs g" aria-label="Carbs per 100 g (g)" required className="input" />
            <input name="fat_100g" type="number" step="0.1" min="0" placeholder="Fat g" aria-label="Fat per 100 g (g)" required className="input" />
          </div>
          <div className="flex gap-2">
            <button className="btn-primary" disabled={busy}>Create food</button>
            <button type="button" className="btn-secondary" onClick={() => setCreating(false)}>Cancel</button>
          </div>
        </form>
      ) : (
        <div className="grid gap-2">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search foods…" aria-label="Search foods" className="input" autoFocus />
          <p className="kicker">{q.trim().length >= 2 ? "Results" : "Recent"}</p>
          <ul className="max-h-64 divide-y divide-divider overflow-y-auto rounded-xl bg-surface px-3">
            {list.map((f) => (
              <li key={f.id}>
                <button type="button" onClick={() => setPicked(f)} className="flex min-h-11 w-full items-center justify-between gap-3 py-2 text-left text-sm">
                  <span>
                    {f.name}
                    {f.brand && <span className="text-muted"> · {f.brand}</span>}
                    {f.is_verified && <span className="ml-1 inline-flex align-[-3px] text-sage" title="Verified"><Icon name="check" size={16} /><span className="sr-only">verified</span></span>}
                  </span>
                  <span className="shrink-0 text-muted tabular-nums">{f.kcal_100g} kcal</span>
                </button>
              </li>
            ))}
            {list.length === 0 && <li className="py-3 text-sm text-muted">Nothing found.</li>}
          </ul>
          <div className="flex flex-wrap justify-between gap-2">
            <button type="button" onClick={() => setQuick(true)} className="btn-secondary btn-sm">Quick add calories</button>
            <button type="button" onClick={() => setCreating(true)} className="btn-secondary btn-sm"><Icon name="plus" size={16} />New food</button>
            <button type="button" onClick={close} className="btn-sm inline-flex min-h-11 items-center px-2 text-[13px] font-semibold text-muted hover:text-text">Close</button>
          </div>
        </div>
      )}
      <ErrorText error={error} />
    </div>
  );
}
