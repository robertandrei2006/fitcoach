"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { play } from "@/lib/motion";

// Modal window built on the native <dialog> + showModal(). The browser then:
//  - closes it on Escape (the "cancel" event, which we turn into onClose),
//  - makes the page behind inert, so Tab stays inside the window,
//  - moves focus to the first control inside.
// We add: close on a click on the backdrop (only when the press also started there), focus back to the opener, and no page
// scroll behind the window (overscroll-contain + overflow hidden on <html>).
// Render it only while open: {open && <Modal …>}. onClose may be called twice (cancel + close
// event), so it must just set the "closed" state.
// The <dialog> is portaled into <body>. The top layer only changes where it is painted: CSS
// inheritance still follows the DOM. Rendered inside e.g. a "pointer-events-none" floating bar, the
// dialog inherited pointer-events: none while showModal() made the rest of the page inert, so
// nothing could be clicked (the rest timer bug). pointer-events-auto is set as well, just in case.
//
// Motion: motion="sheet" slides up from the bottom
// (the rest timer), motion="pop" (default) rises a little and fades in; the backdrop fades. Entering is
// a CSS animation on dialog[open] (globals.css). Leaving: the real dialog closes at once, so the page is
// usable immediately and every way of closing (button, Escape, backdrop, parent unmount) works the
// same; a non-interactive copy of it (inert, pointer-events: none) plays the short reverse on top.
export default function Modal({ onClose, label, className = "", backdrop = "backdrop:bg-black/40", motion = "pop", children }) {
  const ref = useRef(null);
  const onCloseRef = useRef(onClose);
  // true when the last press started on the backdrop. A drag from a field to the backdrop (e.g. while
  // selecting text) is reported as a click on the <dialog>, and must not close it.
  const pressOnBackdrop = useRef(false);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  // Layout effect: the cleanup runs before React removes the <dialog>, so focus can go back
  useLayoutEffect(() => {
    const dialog = ref.current;
    const opener = document.activeElement;
    const html = document.documentElement;
    const prevOverflow = html.style.overflow;
    html.style.overflow = "hidden";
    if (!dialog.open) dialog.showModal();
    return () => {
      const ghost = dialog.open ? copyForExit(dialog) : null;
      if (dialog.open) dialog.close();
      // In development StrictMode unmounts and remounts at once: the dialog is still in the page then
      if (ghost) queueMicrotask(() => !dialog.isConnected && playExit(ghost, motion));
      html.style.overflow = prevOverflow;
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
    // motion is fixed for the life of the modal
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return createPortal(
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={(e) => {
        e.preventDefault(); // the parent unmounts us; it owns the open state
        onCloseRef.current();
      }}
      // Chrome may skip "cancel" on a repeated Escape and close the dialog directly. The event
      // is async: in dev, StrictMode closes and reopens the dialog at mount, so ignore it then.
      onClose={(e) => !e.currentTarget.open && onCloseRef.current()}
      // A click on the ::backdrop is reported on the <dialog> itself (the content sits in a child)
      onPointerDown={(e) => {
        pressOnBackdrop.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        const fromBackdrop = pressOnBackdrop.current;
        pressOnBackdrop.current = false;
        if (e.target === e.currentTarget && fromBackdrop) onCloseRef.current();
      }}
      className={`modal-${motion} pointer-events-auto max-h-full max-w-full overscroll-contain bg-transparent p-0 text-text ${backdrop} ${className}`}
    >
      {children}
    </dialog>,
    document.body,
  );
}

// A visual copy of the open dialog (same classes, content, scroll positions and field values) at the
// same place, with a copy of the backdrop behind it. A <div>, so it never counts as an open dialog.
function copyForExit(dialog) {
  const rect = dialog.getBoundingClientRect();
  const root = document.createElement("div");
  root.setAttribute("aria-hidden", "true");
  root.dataset.modalExit = ""; // npm run check:modals waits for it to be gone
  root.inert = true;
  root.style.cssText = "position:fixed;inset:0;z-index:2147483647;pointer-events:none;";
  const shade = document.createElement("div");
  shade.style.cssText = `position:absolute;inset:0;background:${getComputedStyle(dialog, "::backdrop").backgroundColor}`;
  const panel = document.createElement("div");
  panel.className = dialog.className;
  panel.style.cssText = `position:absolute;margin:0;box-sizing:border-box;left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;height:${rect.height}px;max-width:none;max-height:none;`;
  for (const child of dialog.childNodes) panel.append(child.cloneNode(true));
  root.append(shade, panel);
  // what the user saw: scrolled panels and typed values (cloneNode keeps only the initial ones)
  const from = [dialog, ...dialog.querySelectorAll("*")];
  const to = [panel, ...panel.querySelectorAll("*")];
  from.forEach((el, i) => {
    const copy = to[i];
    if (!copy) return;
    if ("value" in el && el.tagName !== "BUTTON") copy.value = el.value;
    if ("checked" in el) copy.checked = el.checked;
    if (el.scrollTop) copy.dataset.scrollTop = el.scrollTop;
  });
  return { root, shade, panel };
}

function playExit({ root, shade, panel }, motion) {
  document.body.append(root);
  root.querySelectorAll("[data-scroll-top]").forEach((el) => (el.scrollTop = Number(el.dataset.scrollTop)));
  // ease-out like every other UI motion (never ease-in: its slow start delays what the user watches);
  // shorter than the entrance
  const sheet = motion === "sheet";
  const fade = [{ opacity: 1 }, { opacity: 0 }]; // with reduced motion: only a fade
  const opts = { duration: sheet ? "base" : "fast", easing: "out", fill: "forwards", reduced: fade };
  const out = play(panel, sheet
    ? [{ transform: "translateY(0)" }, { transform: "translateY(100%)" }]
    : [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(8px) scale(0.98)" }], opts);
  play(shade, fade, opts);
  if (!out) return root.remove();
  out.finished.finally(() => root.remove());
}
