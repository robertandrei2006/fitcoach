"use client";

import { useEffect, useRef, useState } from "react";
import { api, useAction, ErrorText } from "@/components/api";
import { Icon } from "@/components/icons";
import RestTimer, { notifySetSaved } from "@/components/client/RestTimer";
import BottomBar from "@/components/BottomBar";
import { play } from "@/lib/motion";
import { barStyle } from "@/components/charts";

const COLS = "grid grid-cols-[1.25rem_minmax(0,1fr)_3.75rem_3.25rem_2.75rem] items-center gap-2 min-[380px]:grid-cols-[1.5rem_minmax(0,1fr)_4.25rem_3.75rem_2.75rem]";
const NUM = "input h-11 min-h-11 border-transparent bg-surface-sunk px-1 py-0 text-center text-[15px] font-bold tabular-nums focus:bg-surface";

const restText = (s) => (s >= 60 ? `${Math.floor(s / 60)}${s % 60 ? `:${String(s % 60).padStart(2, "0")}` : ""} min` : `${s} s`);

// One set row: kg + reps fields and a check button that saves it (upsert).
// When the server has saved the set, the row shows it at once (before the page data is refreshed):
// the check mark draws in from the left and the row glows sage for a moment (feedback, ~300 ms).
// The animation starts after the save succeeded and never delays it.
function SetRow({ workoutId, we, setNumber, logged, onRecord }) {
  const { run, busy, error } = useAction();
  const target = we.target_weight_kg ?? "";
  const prev = we.previous?.sets?.find((s) => s.set === setNumber);
  const [savedNow, setSavedNow] = useState(false);
  const [seenLogged, setSeenLogged] = useState(logged);
  if (seenLogged !== logged) {
    // fresh data from the server: it is the truth again (e.g. after "Remove last set")
    setSeenLogged(logged);
    setSavedNow(false);
  }
  const isLogged = !!logged || savedNow;
  const [confirmed, setConfirmed] = useState({ n: 0, first: false });
  const check = useRef(null);
  const tint = useRef(null);

  useEffect(() => {
    if (!confirmed.n) return;
    if (confirmed.first) play(check.current, [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }], { duration: "slow", easing: "out" });
    play(tint.current, [{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 0 }], { duration: "slow", easing: "out" });
  }, [confirmed]);

  async function save(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget).entries());
    const res = await run(() =>
      api(`/api/workouts/${workoutId}/sets`, {
        method: "POST",
        body: { workout_exercise_id: we.id, set_number: setNumber, reps: data.reps, weight_kg: data.weight_kg || 0 },
      })
    );
    if (res) {
      notifySetSaved(we.rest_seconds); // prepares (or starts) the rest timer
      setConfirmed((c) => ({ n: c.n + 1, first: !isLogged }));
      setSavedNow(true);
    }
    if (res?.record) onRecord(res.record);
  }

  return (
    <form onSubmit={save} className={`${COLS} relative isolate py-2.5`}>
      <span ref={tint} aria-hidden="true" className="pointer-events-none absolute inset-x-[-8px] inset-y-1 -z-10 rounded-xl bg-sage-soft opacity-0" />
      <span className="text-[15px] font-bold">{setNumber}</span>
      <span className="truncate text-[13px] text-muted tabular-nums">{prev ? `${prev.kg} × ${prev.reps}` : "-"}</span>
      <input name="weight_kg" type="number" step="0.5" min="0" inputMode="decimal" aria-label={`Set ${setNumber} kg`}
        defaultValue={logged?.weight_kg ?? target} className={NUM} />
      <input name="reps" type="number" min="0" max="100" inputMode="numeric" aria-label={`Set ${setNumber} reps`} required
        defaultValue={logged?.reps ?? ""} placeholder={String(we.target_reps)} className={NUM} />
      <button disabled={busy} aria-label={isLogged ? `Set ${setNumber} saved, save again` : `Save set ${setNumber}`}
        className={`press flex size-11 items-center justify-center rounded-xl transition ${
          isLogged ? "bg-sage text-on-sage" : "border-[1.5px] border-border-strong bg-surface text-faint hover:text-muted"}`}>
        <span ref={check} className="flex"><Icon name="check" size={20} strokeWidth={2.5} className={isLogged ? "" : "opacity-40"} /></span>
      </button>
      {error && <span role="alert" className="col-span-5 text-xs font-semibold text-alert-dark">{error}</span>}
    </form>
  );
}

function ExerciseCard({ workoutId, we }) {
  // Extra sets beyond the target can be added
  const loggedMax = Math.max(0, ...we.sets.map((s) => s.set_number));
  const [count, setCount] = useState(Math.max(we.target_sets, loggedMax));
  const bySet = Object.fromEntries(we.sets.map((s) => [s.set_number, s]));
  const { run } = useAction();
  const [record, setRecord] = useState(null);

  return (
    <section className="grid gap-3" aria-labelledby={`ex-${we.id}`}>
      <div>
        <div className="flex items-baseline justify-between gap-2">
          <h2 id={`ex-${we.id}`} className="text-[24px] leading-tight">{we.name}</h2>
          <span className="shrink-0 text-xs font-bold text-muted tabular-nums">{we.sets.length}/{we.target_sets} sets</span>
        </div>
        <p className="mt-0.5 text-sm text-muted">
          {we.target_sets} × {we.target_reps}
          {we.target_weight_kg ? ` at ${we.target_weight_kg} kg` : ""}
          {we.rest_seconds ? ` · rest ${restText(we.rest_seconds)}` : ""} · {we.muscle_group}
        </p>
        {we.notes && (
          <p className="mt-2 flex gap-2 rounded-2xl bg-mauve-soft px-3 py-2 text-sm text-mauve-dark">
            <Icon name="chat" size={16} className="mt-0.5" /><span>{we.notes}</span>
          </p>
        )}
      </div>

      <div className="card card-main px-4 py-3 min-[380px]:px-[18px]">
        <div className={`${COLS} pb-1 text-[11px] font-bold tracking-wide text-muted uppercase`} aria-hidden="true">
          <span>Set</span><span>Last time</span><span className="text-center">kg</span><span className="text-center">Reps</span><span />
        </div>
        <div className="divide-y divide-divider">
          {Array.from({ length: count }, (_, i) => i + 1).map((n) => (
            <SetRow key={n} workoutId={workoutId} we={we} setNumber={n} logged={bySet[n]} onRecord={setRecord} />
          ))}
        </div>
        <div className="mt-1 flex flex-wrap gap-x-4 border-t border-divider pt-1 text-sm">
          {count < 20 && (
            <button type="button" className="inline-flex min-h-11 items-center gap-1 font-bold text-link" onClick={() => setCount(count + 1)}>
              <Icon name="plus" size={16} />Add set
            </button>
          )}
          {bySet[count] && (
            <button type="button" className="inline-flex min-h-11 items-center font-semibold text-alert-dark"
              onClick={() => window.confirm(`Remove set ${count} of ${we.name}?`) &&
                run(() => api(`/api/sets/${bySet[count].id}`, { method: "DELETE" }))}>
              Remove last set
            </button>
          )}
        </div>
      </div>

      {/* A new record is rare: it rises in, the trophy pops (keyed, so a newer record plays again) */}
      {record && (
        <div key={`${record.weight_kg}x${record.reps}`} role="status" className="hero enter-up flex items-center gap-3.5 px-[18px] py-4">
          <span className="enter-pop flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-hero-kicker/15 text-hero-kicker">
            <Icon name="trophy" size={22} />
          </span>
          <span className="text-on-hero">
            <span className="block text-[15px] font-bold">New personal record</span>
            <span className="block text-[13px] text-on-hero-muted">
              {record.weight_kg} kg × {record.reps} · estimated 1RM {record.e1rm} kg (previous best {record.previous_best} kg)
            </span>
          </span>
        </div>
      )}
    </section>
  );
}

export default function WorkoutLogger({ workout, exercises }) {
  const { run, busy, error } = useAction();
  const setStatus = (status) => run(() => api(`/api/workouts/${workout.id}`, { method: "PUT", body: { status } }));
  const logged = exercises.reduce((n, we) => n + we.sets.length, 0);
  const target = exercises.reduce((n, we) => n + we.target_sets, 0);

  return (
    <div className="grid gap-7">
      <div>
        <div className="flex justify-between text-xs font-semibold text-muted">
          <span>{exercises.length} exercises</span><span className="tabular-nums">{logged} of {target} sets</span>
        </div>
        <div className="bar-track mt-1.5 h-[5px] bg-track" role="progressbar" aria-label="Sets logged"
          aria-valuemin={0} aria-valuemax={target} aria-valuenow={Math.min(logged, target)}>
          <div className="bar-fill h-[5px] bg-mauve" style={barStyle(target ? logged / target : 0)} />
        </div>
      </div>

      {exercises.map((we) => <ExerciseCard key={we.id} workoutId={workout.id} we={we} />)}

      <div className="flex flex-wrap gap-2">
        {workout.status === "done" && (
          <button className="btn-secondary flex-1" disabled={busy} onClick={() => setStatus("planned")}>Mark as not done</button>
        )}
        {workout.status === "planned" && (
          <button className="btn-secondary flex-1" disabled={busy} onClick={() => setStatus("skipped")}>Skip this workout</button>
        )}
      </div>
      <ErrorText error={error} />

      {/* Floating bottom bar: rest timer + finish */}
      <BottomBar className="pointer-events-none fixed inset-x-0 bottom-0 z-30 mx-auto flex max-w-lg gap-2.5 px-4 pb-[max(20px,env(safe-area-inset-bottom))] min-[380px]:px-6">
        <RestTimer />
        {workout.status !== "done" && (
          <button className="btn-primary pointer-events-auto h-14 shrink-0 rounded-[22px] px-6 text-[15px] shadow-float" disabled={busy}
            onClick={() => setStatus("done")}>
            Finish
          </button>
        )}
      </BottomBar>
    </div>
  );
}
