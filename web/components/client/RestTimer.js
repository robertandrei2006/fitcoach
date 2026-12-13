"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Modal from "@/components/Modal";
import { Icon } from "@/components/icons";
import { play } from "@/lib/motion";

// ---------------------------------------------------------------------
// Rest timer for the workout page.
//  - a pill in the workout's bottom bar opens a panel: choose the rest (presets or +/- 15 s), start
//  - when the panel is closed the timer stays visible as a small pill,
//    with its own pause / resume / restart button
//  - when the time is up: sound + vibration, and "Start again" restarts it
// The state is kept in localStorage with the END time (not a counter), so the
// timer stays correct if the phone screen locks or the page is reloaded.
// ---------------------------------------------------------------------

const KEY = "fc-rest-timer";
const PRESETS = [30, 60, 90, 120, 180];
const DEFAULT = { status: "idle", duration: 90, endAt: null, remaining: 90, auto: false };

let state = null;
const listeners = new Set();

function load() {
  if (state) return state;
  try {
    state = { ...DEFAULT, ...JSON.parse(localStorage.getItem(KEY) || "{}") };
  } catch {
    state = { ...DEFAULT };
  }
  return state;
}

function save(next) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* private mode: works until the page is closed */
  }
  listeners.forEach((fn) => fn());
}

const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

// ---- sound (the browser allows audio only after a tap, so it is created in start()) ----
let audio = null;
function unlockAudio() {
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === "suspended") audio.resume();
  } catch {
    audio = null;
  }
}
function beep() {
  if (audio) {
    [0, 0.35, 0.7].forEach((t) => {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.25, audio.currentTime + t);
      gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + t + 0.25);
      osc.connect(gain).connect(audio.destination);
      osc.start(audio.currentTime + t);
      osc.stop(audio.currentTime + t + 0.25);
    });
  }
  navigator.vibrate?.([300, 150, 300]);
}

// ---- actions ----
const timer = {
  // Set the rest to this many seconds, right away, keeping the state:
  // running keeps running from the new value, paused stays paused on it, not started / done shows it.
  setDuration(seconds) {
    const s = load();
    const duration = Math.min(Math.max(seconds, 5), 900);
    if (s.status === "running") save({ ...s, duration, endAt: Date.now() + duration * 1000, remaining: duration });
    else save({ ...s, duration, remaining: duration, endAt: null, status: s.status === "paused" ? "paused" : "idle" });
  },
  start(seconds) {
    unlockAudio();
    const s = load();
    const duration = seconds ?? s.duration;
    save({ ...s, status: "running", duration, endAt: Date.now() + duration * 1000, remaining: duration });
  },
  pause() {
    const s = load();
    save({ ...s, status: "paused", remaining: Math.max(0, Math.ceil((s.endAt - Date.now()) / 1000)), endAt: null });
  },
  resume() {
    unlockAudio();
    const s = load();
    save({ ...s, status: "running", endAt: Date.now() + s.remaining * 1000 });
  },
  adjust(delta) {
    const s = load();
    if (s.status === "running") save({ ...s, endAt: Math.max(Date.now() + 1000, s.endAt + delta * 1000) });
    else if (s.status === "paused") save({ ...s, remaining: Math.max(1, s.remaining + delta) });
    else timer.setDuration(s.duration + delta);
  },
  reset() {
    const s = load();
    save({ ...s, status: "idle", endAt: null, remaining: s.duration });
  },
  finish() {
    save({ ...load(), status: "done", endAt: null, remaining: 0 });
  },
  setAuto(auto) {
    save({ ...load(), auto });
  },
};

// Called by the workout logger after a set is saved
export function notifySetSaved(restSeconds) {
  window.dispatchEvent(new CustomEvent("fc:set-saved", { detail: { rest: restSeconds } }));
}

const RING = 2 * Math.PI * 52; // circumference of the ring in the panel

// The ring of the panel. React draws it from the state (right on load, and with reduced motion it
// simply steps with the countdown). While running, one linear animation, as long as the rest that is
// left, moves it continuously to the end, so it glides instead of jumping 4 times a second.
// (stroke-dashoffset, not transform: a small SVG, no layout, the documented exception.)
function Ring({ s, progress }) {
  const circle = useRef(null);
  useEffect(() => {
    if (s.status !== "running") return;
    const left = s.endAt - Date.now();
    if (left <= 0) return;
    const from = RING * (1 - Math.min(1, Math.max(0, 1 - left / (s.duration * 1000))));
    const a = play(circle.current, [{ strokeDashoffset: from }, { strokeDashoffset: 0 }], { duration: left, easing: "linear", fill: "forwards" });
    return () => a?.cancel();
  }, [s.status, s.endAt, s.duration]);
  const empty = progress <= 0 && s.status !== "running";
  return (
    <circle ref={circle} cx="60" cy="60" r="52" fill="none" className={`${s.status === "done" ? "stroke-alert" : "stroke-mauve"} ${empty ? "opacity-0" : ""}`}
      strokeWidth="8" strokeLinecap="round" strokeDasharray={RING} strokeDashoffset={RING * (1 - progress)} transform="rotate(-90 60 60)" />
  );
}

const fmt = (sec) => `${Math.floor(sec / 60)}:${String(Math.max(0, sec) % 60).padStart(2, "0")}`;

export default function RestTimer({ defaultRest = 90 }) {
  const s = useSyncExternalStore(subscribe, load, () => DEFAULT);
  const [open, setOpen] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  // Tick while running; detect the end
  useEffect(() => {
    if (s.status !== "running") return;
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (s.endAt <= t) {
        const late = t - s.endAt;
        timer.finish();
        if (late < 5000) beep(); // no beep if the page was closed long ago
      }
    }, 250);
    return () => clearInterval(id);
  }, [s.status, s.endAt]);

  // After a set is saved: prepare (or auto-start) the rest of that exercise
  useEffect(() => {
    const onSet = (e) => {
      const rest = e.detail?.rest || defaultRest;
      const cur = load();
      if (cur.auto) timer.start(rest);
      else if (cur.status === "idle" || cur.status === "done") timer.setDuration(rest);
    };
    window.addEventListener("fc:set-saved", onSet);
    return () => window.removeEventListener("fc:set-saved", onSet);
  }, [defaultRest]);

  // Rest just ended while the page is open: the pill pulses gently once (the sound / vibration is the
  // main signal; the pulse shows where to look). Not on a page that opens with the rest already over.
  const pill = useRef(null);
  const lastStatus = useRef(s.status);
  useEffect(() => {
    if (lastStatus.current === "running" && s.status === "done") {
      play(pill.current, [{ transform: "scale(1)" }, { transform: "scale(1.04)" }, { transform: "scale(1)" }], { duration: "slow", easing: "in-out", iterations: 2 });
    }
    lastStatus.current = s.status;
  }, [s.status]);

  const remaining = s.status === "running" ? Math.max(0, Math.ceil((s.endAt - now) / 1000)) : s.status === "idle" ? s.duration : s.remaining;
  const progress = s.duration ? 1 - remaining / s.duration : 0;

  // Main button of the pill / panel depending on the state
  const primary = {
    idle: { icon: "play", label: "Start rest timer", run: () => timer.start() },
    running: { icon: "pause", label: "Pause rest timer", run: timer.pause },
    paused: { icon: "play", label: "Resume rest timer", run: timer.resume },
    done: { icon: "restart", label: "Start rest timer again", run: () => timer.start() },
  }[s.status];

  return (
    <>
      {/* Pill in the bottom bar of the workout page (WorkoutLogger places it) */}
      <div ref={pill} className={`pointer-events-auto flex h-14 min-w-0 flex-1 items-center gap-1 rounded-[22px] border pl-1.5 pr-1.5 shadow-float ${
        s.status === "done" ? "border-alert bg-alert-soft text-alert-dark" : "border-border bg-surface text-text"}`}>
        <button type="button" onClick={() => setOpen(true)} aria-label="Open rest timer"
          className="press flex h-11 min-w-0 flex-1 items-center gap-2 rounded-2xl px-2.5 text-left transition">
          <Icon name="timer" size={20} className={s.status === "done" ? "" : "text-mauve"} />
          <span className="text-[13px] font-semibold text-muted">{s.status === "done" ? "Rest over" : "Rest"}</span>
          <span className="font-display text-[22px] leading-none tabular-nums">{s.status === "done" ? "Go!" : fmt(remaining)}</span>
        </button>
        <button type="button" onClick={primary.run} aria-label={primary.label}
          className="press flex size-11 shrink-0 items-center justify-center rounded-2xl bg-surface-sunk text-text transition">
          <Icon name={primary.icon} size={18} />
        </button>
      </div>

      {/* Panel */}
      {open && (
        <Modal label="Rest timer" motion="sheet" onClose={() => setOpen(false)} className="mx-auto mb-0 mt-auto w-full max-w-lg">
          <div className="max-h-[100dvh] overflow-y-auto overscroll-contain rounded-t-[28px] bg-surface p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-text">
            <div className="flex items-center justify-between">
              <h2 className="text-[22px]">Rest timer</h2>
              <button type="button" onClick={() => setOpen(false)} className="icon-btn" aria-label="Close"><Icon name="close" size={20} /></button>
            </div>

            <div className="my-4 flex items-center justify-center gap-4">
              <button type="button" onClick={() => timer.adjust(-15)} className="btn-secondary size-14 rounded-2xl p-0 tabular-nums" aria-label="15 seconds less">−15</button>
              <svg width="168" height="168" viewBox="0 0 120 120" aria-hidden>
                <circle cx="60" cy="60" r="52" fill="none" className="stroke-track" strokeWidth="8" />
                <Ring s={s} progress={progress} />
                <text x="60" y="69" textAnchor="middle" fontSize="28" fontWeight="500" className="fill-text font-display">
                  {s.status === "done" ? "Go!" : fmt(remaining)}
                </text>
              </svg>
              <button type="button" onClick={() => timer.adjust(15)} className="btn-secondary size-14 rounded-2xl p-0 tabular-nums" aria-label="15 seconds more">+15</button>
            </div>
            <p className="sr-only" aria-live="polite">{s.status === "done" ? "Rest is over" : ""}</p>

            <div className="mb-4 flex flex-wrap justify-center gap-2">
              {PRESETS.map((p) => (
                <button key={p} type="button" onClick={() => timer.setDuration(p)}
                  aria-pressed={s.duration === p}
                  className="chip px-4 tabular-nums">
                  {p < 60 ? `${p}s` : fmt(p)}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={primary.run} className="btn-primary btn-lg"><Icon name={primary.icon} size={18} />{primary.label.replace(" rest timer", "")}</button>
              <button type="button" onClick={timer.reset} className="btn-secondary btn-lg" disabled={s.status === "idle"}>Reset</button>
            </div>

            <label className="mt-4 flex min-h-11 items-center gap-3 text-sm text-text-body">
              <input type="checkbox" checked={s.auto} onChange={(e) => timer.setAuto(e.target.checked)} className="size-5 shrink-0" />
              Start automatically after each saved set (with the trainer&apos;s rest time)
            </label>
          </div>
        </Modal>
      )}
    </>
  );
}
