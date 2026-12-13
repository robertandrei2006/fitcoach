"use client";

import { useEffect, useRef } from "react";

// Fixed bars at the bottom of the screen (pill nav, action bars, the workout bar, the save bar of the
// workout editor) register here. The tallest one that is currently position: fixed sets
// --fc-bottom-bar on <html> to its height plus a 16 px gap, and <body> has that much padding at the
// bottom (globals.css), so the last content of every page can scroll fully above the bar.
// The bars include env(safe-area-inset-bottom) in their own bottom padding, so the measured height
// covers the iPhone home indicator / Safari toolbar area too.
const bars = new Map();
const GAP = 16;

function update() {
  let h = 0;
  for (const el of bars.keys()) {
    // hidden (md:hidden → 0 px) or static on a laptop (the editor's save bar) → not over the content
    if (el.isConnected && getComputedStyle(el).position === "fixed") h = Math.max(h, el.getBoundingClientRect().height);
  }
  const root = document.documentElement.style;
  if (h > 0) root.setProperty("--fc-bottom-bar", `${Math.ceil(h) + GAP}px`);
  else root.removeProperty("--fc-bottom-bar");
}

// Returns a ref for the bar's outermost element (the one that is position: fixed)
export function useBottomBar() {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    bars.set(el, true);
    // border-box: also reacts when the safe-area padding changes (rotation)
    const ro = new ResizeObserver(update);
    ro.observe(el, { box: "border-box" });
    window.addEventListener("resize", update);
    update();
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", update);
      bars.delete(el);
      update();
    };
  }, []);
  return ref;
}

// <BottomBar className="fixed inset-x-0 bottom-0 …">…</BottomBar>, usable from server components
export default function BottomBar({ as: Tag = "div", children, ...props }) {
  const ref = useBottomBar();
  return <Tag ref={ref} {...props}>{children}</Tag>;
}
