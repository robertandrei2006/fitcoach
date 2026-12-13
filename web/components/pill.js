"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { play, reducedMotion } from "@/lib/motion";

// Sliding active pill for the pill navs and segmented controls (technique from the animate skill's
// "tab indicator" recipe: clip a copy instead of moving a box).
//
// The component renders its items twice, with the same layout:
//  - the base list (real links / buttons): at rest the active item draws the pill itself, as before,
//    so the server HTML is already right and nothing depends on JS;
//  - an aria-hidden overlay (class "pill-overlay") filled with the pill color, its items in the
//    active text color, hidden at rest.
// When the active item changes, the overlay is shown and its clip-path (an inset with round corners)
// slides from the old item to the new one, while the base active item drops its pill (CSS rules in
// globals.css under [data-pill-moving]). Text and background change together, the corners never
// stretch, and only clip-path / transform are animated. A second change mid-way starts from where the
// pill is on screen. With flip, items that move because the active one grew (bottom nav: only the
// active tab shows its label) glide to their new place with a transform.
//
// Mark items with data-pill-item (same order in both lists) and the active one with data-pill-active.
function measure(base) {
  const box = base.getBoundingClientRect();
  const items = [...base.querySelectorAll("[data-pill-item]")];
  return {
    items: items.map((el) => {
      const r = el.getBoundingClientRect();
      return { t: r.top - box.top, r: box.right - r.right, b: box.bottom - r.bottom, l: r.left - box.left };
    }),
    active: items.findIndex((el) => el.hasAttribute("data-pill-active")),
  };
}
const inset = (r) => `inset(${r.t}px ${r.r}px ${r.b}px ${r.l}px round 999px)`;

export function useSlidingPill(activeKey, { flip = false } = {}) {
  const wrap = useRef(null);
  const base = useRef(null);
  const overlay = useRef(null);
  const last = useRef(null);
  const running = useRef([]);

  // Keep the last layout up to date (fonts loading, window resized) while nothing moves
  useLayoutEffect(() => {
    const el = base.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      if (!running.current.length) last.current = measure(el);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useLayoutEffect(() => {
    const w = wrap.current, b = base.current, o = overlay.current;
    if (!w || !b || !o) return;
    const now = measure(b);
    const prev = last.current;
    last.current = now;
    if (!prev || prev.active < 0 || now.active < 0 || prev.active === now.active || reducedMotion()) return;
    // a list that scrolls sideways (very narrow screens): no slide, the pill just switches
    if (b.scrollWidth > b.clientWidth + 1 || w.scrollWidth > w.clientWidth + 1) return;

    const from = running.current.length ? getComputedStyle(o).clipPath : inset(prev.items[prev.active]);
    running.current.forEach((a) => a.cancel());
    const anims = [];
    w.setAttribute("data-pill-moving", "");
    const slide = play(o, [{ clipPath: from }, { clipPath: inset(now.items[now.active]) }], { duration: "base", easing: "in-out" });
    if (!slide) {
      w.removeAttribute("data-pill-moving");
      return;
    }
    anims.push(slide);
    if (flip) {
      const baseItems = b.querySelectorAll("[data-pill-item]");
      const overItems = o.querySelectorAll("[data-pill-item]");
      now.items.forEach((r, i) => {
        const dx = (prev.items[i]?.l ?? r.l) - r.l;
        if (Math.abs(dx) < 0.5) return;
        for (const el of [baseItems[i], overItems[i]]) {
          const a = play(el, [{ transform: `translateX(${dx}px)` }, { transform: "none" }], { duration: "base", easing: "in-out" });
          if (a) anims.push(a);
        }
      });
    }
    running.current = anims;
    slide.finished.then(
      () => {
        if (running.current !== anims) return;
        running.current = [];
        w.removeAttribute("data-pill-moving");
      },
      () => { /* cancelled by a newer change, which owns the state now */ },
    );
  }, [activeKey, flip]);

  return { wrap, base, overlay };
}

// The active item of a nav, switched as soon as a link is tapped (the page may take a moment to load),
// so the pill answers the tap at once. Back to the URL's item when the URL (or `current`) changes.
export function usePendingActive(current) {
  const pathname = usePathname();
  const [pending, setPending] = useState(null);
  // the URL (path, or the item chosen from it, e.g. ?tab=) changed: the page has caught up
  const now = `${pathname}|${current}`;
  const [seen, setSeen] = useState(now);
  if (seen !== now) {
    setSeen(now);
    setPending(null);
  }
  const onTap = (key) => (e) => {
    // new tab / window: the current page does not change
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
    setPending(key);
  };
  return [pending ?? current, onTap];
}
