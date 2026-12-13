"use client";

import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { api, ErrorText } from "@/components/api";
import { MUSCLE_GROUPS, fmtDateTime } from "@/lib/format";
import { Icon } from "@/components/icons";
import BottomBar from "@/components/BottomBar";

// (crypto.randomUUID is not available on plain http from a phone, so a counter is used)
let nextKey = 0;
const emptyRow = () => ({ key: `new-${nextKey++}`, exercise_id: "", target_sets: 3, target_reps: 10, target_weight_kg: "", rest_seconds: 90, notes: "" });

// Drafts in localStorage. Storage can be missing or blocked (private mode, disabled site data), and then
// every access throws: the form must still work, just without drafts.
function readDraftText(key) {
  if (!key) return null;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function parseDraft(text) {
  try {
    const d = JSON.parse(text ?? "null");
    return d && d.meta && Array.isArray(d.rows) && d.rows.length > 0 ? d : null;
  } catch {
    return null;
  }
}
// a draft saved in another tab also shows up here
const subscribeStorage = (cb) => {
  window.addEventListener("storage", cb);
  return () => window.removeEventListener("storage", cb);
};
function writeDraft(key, value) {
  if (!key) return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}
function removeDraft(key) {
  if (!key) return;
  try {
    localStorage.removeItem(key);
  } catch {}
}

// Create / edit a workout (used by trainers for their clients and by
// TOOLS_ONLY clients for themselves).
//  - library:  all exercises
//  - initial:  { workout, exercises } when editing
//  - clientId: set when a trainer creates a workout for a client
//  - doneHref: where to go after saving (":id" is replaced by the workout id)
//  - draftKey: localStorage key of this form's draft (per user and per workout / client, set by the page)
export default function WorkoutBuilder({ library, initial, clientId, defaultDate, doneHref, draftKey }) {
  const w = initial?.workout;
  const id = useId();
  const [rows, setRows] = useState(
    initial?.exercises?.length
      ? initial.exercises.map((e) => ({ ...e, key: String(e.id), target_weight_kg: e.target_weight_kg ?? "", rest_seconds: e.rest_seconds ?? "", notes: e.notes ?? "" }))
      : [emptyRow()]
  );
  const [meta, setMeta] = useState({
    name: w?.name ?? "",
    scheduled_date: w?.scheduled_date ?? defaultDate ?? "",
    notes: w?.notes ?? "",
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // true after the first change: leaving the page then asks for a confirmation
  const [dirty, setDirty] = useState(false);
  // A draft left from an earlier visit is offered until the user continues it, discards it or edits the
  // form (from then on the stored draft is this visit's own). The server has no localStorage: null there.
  const draftText = useSyncExternalStore(subscribeStorage, () => readDraftText(draftKey), () => null);
  const storedDraft = useMemo(() => parseDraft(draftText), [draftText]);
  const [offerClosed, setOfferClosed] = useState(false);
  const draft = !offerClosed && !dirty ? storedDraft : null;
  const saving = useRef(false);
  // the draft buttons disappear after a click, so focus moves to the first field instead of <body>
  const nameRef = useRef(null);

  // Every change is kept as a draft, so leaving with Back (which cannot be stopped) loses nothing
  useEffect(() => {
    if (dirty && !saving.current) writeDraft(draftKey, { meta, rows, saved_at: Date.now() });
  }, [dirty, meta, rows, draftKey]);

  useEffect(() => {
    if (!dirty) return;
    const LEAVE = "You have unsaved changes to this workout. Leave the page and lose them?";
    const here = location.pathname + location.search;
    const samePage = (url) => url.origin === location.origin && url.pathname + url.search === here;

    // Reload, closing the tab, typing a URL
    const warn = (e) => {
      if (saving.current) return;
      e.preventDefault();
      e.returnValue = ""; // older browsers need it to show the dialog
    };
    // Client-side links (Next <Link>) do not fire beforeunload, so they are checked here.
    // Links inside this page (e.g. "Skip to content", #main) do not leave it, so they pass.
    // Back / Forward are not stopped (the Next.js router has already rendered the other page): the draft
    // is offered when the user comes back.
    const onClick = (e) => {
      const a = e.target.closest?.("a[href]");
      if (!a || saving.current || a.target === "_blank" || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      if (samePage(new URL(a.href, location.href))) return;
      if (window.confirm(LEAVE)) {
        removeDraft(draftKey); // the user chose to lose the changes
      } else {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", warn);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("click", onClick, true);
    };
  }, [dirty, draftKey]);

  // Any edit means "start from what is on screen": the old draft is no longer offered (the new one replaces it)
  const edited = () => setDirty(true);
  const continueDraft = () => {
    // rows without an id get fresh keys, so they cannot clash with rows added later
    setRows(draft.rows.map((r) => ({ ...r, key: r.id ? String(r.id) : `new-${nextKey++}` })));
    setMeta(draft.meta);
    setOfferClosed(true);
    setDirty(true);
    nameRef.current?.focus();
  };
  const discardDraft = () => {
    removeDraft(draftKey);
    setOfferClosed(true);
    nameRef.current?.focus();
  };
  const changeMeta = (field) => (e) => setMeta((m) => ({ ...m, [field]: e.target.value }));

  const changeRows = (next) => {
    setRows(next);
    edited();
  };
  const update = (key, field, value) => changeRows(rows.map((r) => (r.key === key ? { ...r, [field]: value } : r)));
  const move = (i, dir) => {
    const next = [...rows];
    [next[i], next[i + dir]] = [next[i + dir], next[i]];
    changeRows(next);
  };

  async function onSubmit(e) {
    e.preventDefault();
    const form = Object.fromEntries(new FormData(e.currentTarget).entries());
    const body = {
      ...form,
      client_id: clientId,
      exercises: rows.map(({ id, exercise_id, target_sets, target_reps, target_weight_kg, rest_seconds, notes }) => ({
        id, exercise_id, target_sets, target_reps, target_weight_kg, rest_seconds, notes,
      })),
    };
    setBusy(true);
    setError("");
    try {
      const res = w
        ? await api(`/api/workouts/${w.id}`, { method: "PUT", body })
        : await api("/api/workouts", { method: "POST", body });
      saving.current = true; // saved: no "unsaved changes" warning on the redirect, no new draft
      removeDraft(draftKey);
      window.location.href = doneHref.replace(":id", w?.id ?? res.id);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  const grouped = MUSCLE_GROUPS.map((g) => [g, library.filter((x) => x.muscle_group === g)]);

  const FIELDS = [["target_sets", "Sets", 1, 20, 1], ["target_reps", "Reps", 1, 100, 1], ["target_weight_kg", "kg", 0, 1000, 0.5], ["rest_seconds", "Rest s", 0, 900, 5]];
  // laptop: one line per exercise (name | sets | reps | kg | rest | actions); phone: stacked
  const GRID = "@2xl:grid @2xl:grid-cols-[minmax(0,1fr)_68px_68px_84px_84px_auto] @2xl:items-center @2xl:gap-2";

  return (
    <form onSubmit={onSubmit} onChange={edited} className="grid gap-5">
      {draft && (
        <section role="region" aria-label="Unsaved draft" className="card grid gap-3 border-[1.5px] border-dashed border-border-strong bg-surface-sunk">
          <p className="text-sm text-text-body">
            You have an unsaved draft of this workout from {fmtDateTime(draft.saved_at)}.
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-dark btn-sm" onClick={continueDraft}>Continue draft</button>
            <button type="button" className="btn-secondary btn-sm" onClick={discardDraft}>Discard</button>
          </div>
        </section>
      )}
      <section className="card card-main grid gap-4 sm:grid-cols-2 md:p-6">
        <div>
          <label className="label" htmlFor={`${id}-name`}>Name</label>
          <input id={`${id}-name`} ref={nameRef} name="name" required maxLength={100} value={meta.name} onChange={changeMeta("name")} placeholder="e.g. Upper Body" className="input" />
        </div>
        <div>
          <label className="label" htmlFor={`${id}-date`}>Date</label>
          <input id={`${id}-date`} name="scheduled_date" type="date" required value={meta.scheduled_date} onChange={changeMeta("scheduled_date")} className="input" />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor={`${id}-notes`}>Notes</label>
          <textarea id={`${id}-notes`} name="notes" rows={2} value={meta.notes} onChange={changeMeta("notes")} className="input" placeholder="Instructions for this session" />
        </div>
      </section>

      <section className="@container card card-main md:p-6" aria-labelledby={`${id}-ex`}>
        <div className="flex items-baseline justify-between gap-2">
          <h2 id={`${id}-ex`} className="text-[22px]">Exercises</h2>
          <p className="text-[13px] text-muted">{rows.length} in this workout</p>
        </div>
        <div className={`mt-3 hidden border-b border-border pb-2 text-[11px] font-bold tracking-[1px] text-muted uppercase ${GRID}`} aria-hidden="true">
          <span>Exercise</span><span>Sets</span><span>Reps</span><span>Weight</span><span>Rest</span><span className="w-[136px]" />
        </div>
        <ol className="divide-y divide-divider">
          {rows.map((r, i) => (
            <li key={r.key} className="grid gap-2 py-4">
              <div className={`grid gap-2 ${GRID}`}>
                <div className="flex items-center gap-2">
                  <span className="w-5 shrink-0 text-sm font-bold text-muted" aria-hidden="true">{i + 1}</span>
                  <select required aria-label={`Exercise ${i + 1}`} value={r.exercise_id} onChange={(e) => update(r.key, "exercise_id", e.target.value)} className="input min-w-0">
                    <option value="">Choose an exercise…</option>
                    {grouped.map(([g, items]) => items.length > 0 && (
                      <optgroup key={g} label={g}>
                        {items.map((x) => <option key={x.id} value={x.id}>{x.name} ({x.equipment})</option>)}
                      </optgroup>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-4 gap-2 @2xl:contents">
                  {FIELDS.map(([field, label, min, max, step]) => (
                    <div key={field}>
                      <label className="label text-xs @2xl:sr-only" htmlFor={`${id}-${r.key}-${field}`}>{label}</label>
                      <input id={`${id}-${r.key}-${field}`} type="number" inputMode={step < 1 ? "decimal" : "numeric"} min={min} max={max} step={step} value={r[field]}
                        required={field === "target_sets" || field === "target_reps"}
                        onChange={(e) => update(r.key, field, e.target.value)} className="input px-2 font-semibold tabular-nums @2xl:px-2.5" />
                    </div>
                  ))}
                </div>
                <div className="flex justify-end gap-1">
                  <button type="button" className="icon-btn" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move exercise ${i + 1} up`}>
                    <Icon name="chevronDown" size={18} className="rotate-180" />
                  </button>
                  <button type="button" className="icon-btn" disabled={i === rows.length - 1} onClick={() => move(i, 1)} aria-label={`Move exercise ${i + 1} down`}>
                    <Icon name="chevronDown" size={18} />
                  </button>
                  <button type="button" className="icon-btn text-alert-dark" disabled={rows.length === 1}
                    onClick={() => changeRows(rows.filter((x) => x.key !== r.key))} aria-label={`Remove exercise ${i + 1}`}>
                    <Icon name="close" size={18} />
                  </button>
                </div>
              </div>
              <input value={r.notes} maxLength={255} onChange={(e) => update(r.key, "notes", e.target.value)} placeholder="Notes for this exercise (optional)"
                aria-label={`Exercise ${i + 1} notes`} className="input text-sm @2xl:ml-7 @2xl:w-[calc(100%-1.75rem)]" />
            </li>
          ))}
        </ol>
        <button type="button" className="btn-dashed w-full" onClick={() => changeRows([...rows, emptyRow()])}><Icon name="plus" size={16} />Add exercise</button>
        {w && <p className="hint mt-3">Removing an exercise also removes the sets already logged for it.</p>}
      </section>

      {/* Save bar: fixed at the bottom of the screen on a phone (BottomBar adds the space below the form so
          the last fields scroll above it), in the flow on a laptop */}
      <BottomBar className="pointer-events-none fixed inset-x-0 bottom-0 z-30 mx-auto max-w-lg px-4 pb-[max(12px,env(safe-area-inset-bottom))] min-[380px]:px-6 md:pointer-events-auto md:static md:max-w-none md:p-0">
        <div className="pointer-events-auto grid gap-2 rounded-[22px] border border-border bg-surface p-2.5 shadow-float md:flex md:items-center md:justify-end md:border-0 md:bg-transparent md:p-0 md:shadow-none">
          <ErrorText error={error} />
          <button className="btn-primary btn-lg w-full md:w-auto" disabled={busy}>{busy ? "Saving…" : w ? "Save changes" : "Create workout"}</button>
        </div>
      </BottomBar>
    </form>
  );
}
