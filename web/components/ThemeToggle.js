"use client";

import { useSyncExternalStore } from "react";
import { THEME_COLOR } from "@/lib/theme";
import { Icon } from "@/components/icons";
import { SegmentedControl } from "@/components/controls";

// Theme preference: "system" (follow the phone / computer), "light" or "dark".
// Saved in localStorage (only in this browser); the class "dark" on <html>
// switches the colors (see globals.css).
const KEY = "fc-theme";
const ORDER = ["system", "light", "dark"];
const LABEL = { system: "Auto", light: "Light", dark: "Dark" };
const ICON = { system: "monitor", light: "sun", dark: "moon" };

function read() {
  try {
    return localStorage.getItem(KEY) || "system";
  } catch {
    return "system";
  }
}

export function applyTheme(theme) {
  const dark = theme === "dark" || (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  const root = document.documentElement;
  // all colors switch in the same frame (no transitions, globals.css [data-theme-switching])
  root.setAttribute("data-theme-switching", "");
  root.classList.toggle("dark", dark);
  requestAnimationFrame(() => requestAnimationFrame(() => root.removeAttribute("data-theme-switching")));
  // browser bar color (the <meta id="theme-color"> in app/layout.js)
  const meta = document.getElementById("theme-color");
  if (meta) meta.content = dark ? THEME_COLOR.dark : THEME_COLOR.light;
}

const listeners = new Set();
function subscribe(fn) {
  listeners.add(fn);
  // when the theme is "system", follow changes of the operating system setting
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const onSystem = () => {
    if (read() === "system") applyTheme("system");
  };
  media.addEventListener("change", onSystem);
  return () => {
    listeners.delete(fn);
    media.removeEventListener("change", onSystem);
  };
}

function save(t) {
  try {
    localStorage.setItem(KEY, t);
  } catch {
    /* private mode: the choice lasts until the page is closed */
  }
  applyTheme(t);
  listeners.forEach((fn) => fn());
}

function useTheme() {
  return useSyncExternalStore(subscribe, read, () => "system");
}

// Compact control for headers and the login pages: a round 44x44 icon button that
// cycles Auto -> Light -> Dark (same order and storage as before the redesign).
export default function ThemeToggle({ className = "" }) {
  const theme = useTheme();
  const next = () => save(ORDER[(ORDER.indexOf(theme) + 1) % ORDER.length]);
  return (
    <button type="button" onClick={next} title={`Theme: ${LABEL[theme]}`} aria-label={`Theme: ${LABEL[theme]}. Change theme`}
      className={`icon-btn ${className}`}>
      <Icon name={ICON[theme]} size={20} />
    </button>
  );
}

// Full control for profile pages: Auto / Light / Dark as a segmented control.
export function ThemeSwitch({ className = "" }) {
  const theme = useTheme();
  return (
    <SegmentedControl
      label="Theme"
      size="sm"
      className={className}
      value={theme}
      onChange={save}
      items={ORDER.map((t) => ({ value: t, label: LABEL[t], icon: <Icon name={ICON[t]} size={16} /> }))}
    />
  );
}
