"use client";

import Link from "next/link";
import { useSlidingPill, usePendingActive } from "@/components/pill";

// Interactive base components. Colors only from tokens (app/globals.css).

// On/off switch: 46x28 track (sage when on), inside a 44 px tall touch target.
// Controlled (checked + onChange) or, with name, also submits "on" in a <form>.
export function Toggle({ checked, onChange, label, name, disabled, className = "" }) {
  return (
    <label className={`inline-flex min-h-11 cursor-pointer items-center gap-3 ${disabled ? "cursor-not-allowed opacity-50" : ""} ${className}`}>
      {label && <span className="text-sm font-semibold">{label}</span>}
      <button
        type="button"
        role="switch"
        aria-checked={!!checked}
        disabled={disabled}
        onClick={() => onChange?.(!checked)}
        className={`relative h-7 w-[46px] shrink-0 rounded-full transition-colors ${checked ? "bg-sage" : "bg-toggle-off"}`}
      >
        {/* the knob slides with transform (ease-in-out: it moves on screen), never with `left` */}
        <span className={`absolute top-[3px] left-[3px] size-[22px] rounded-full bg-surface shadow-pick transition-transform duration-(--duration-base) ease-in-out ${checked ? "translate-x-[18px]" : ""}`} />
      </button>
      {name && <input type="hidden" name={name} value={checked ? "on" : ""} />}
    </label>
  );
}

// Pill-shaped segmented control on the `track` color; the selected item is a `segment` pill
// (= surface in light; lighter than the track in dark) that slides to the new item (components/pill.js).
// items: [{ value, label, icon? }]. Two modes:
//  - links: items have href -> a <nav> of links, the current one gets aria-current="page"
//  - buttons: value + onChange -> a radiogroup
export function SegmentedControl({ items, value, onChange, label, size = "md", className = "" }) {
  const links = items.some((i) => i.href);
  const [active, onTap] = usePendingActive(value);
  const shown = links ? active : value;
  const { wrap, base, overlay } = useSlidingPill(shown);
  const h = size === "sm" ? "min-h-11 px-3.5 text-[13px]" : "min-h-11 px-5 text-sm";
  const layout = (on) => `flex min-w-11 flex-1 items-center justify-center gap-1.5 rounded-full whitespace-nowrap ${h} ${on ? "font-bold" : "font-semibold"}`;
  const item = (on) => `press transition ${layout(on)} ${on ? "bg-segment text-text shadow-pick" : "text-muted hover:text-text"}`;
  // the row may not shrink below its items: in a narrow parent the wrapper scrolls (className overflow-x-auto)
  const row = "flex flex-1 gap-0.5 rounded-full p-1";
  const mark = (on) => ({ "data-pill-item": "", "data-pill-active": on ? "" : undefined });

  const overlayLayer = (
    <div aria-hidden="true" className="pill-overlay pill-overlay-shadow absolute inset-0">
      <div ref={overlay} className={`${row} h-full bg-segment text-text`}>
        {items.map((i) => (
          <span key={i.value} data-pill-item="" className={layout(i.value === shown)}>{i.icon}{i.label}</span>
        ))}
      </div>
    </div>
  );

  return (
    <div ref={wrap} className={`relative inline-flex ${className}`}>
      {links ? (
        <nav ref={base} aria-label={label} data-pill-base="" className={`${row} bg-track`}>
          {items.map((i) => (
            <Link key={i.href} href={i.href} onClick={onTap(i.value)} aria-current={i.value === value ? "page" : undefined}
              className={item(i.value === shown)} {...mark(i.value === shown)}>
              {i.icon}{i.label}
            </Link>
          ))}
        </nav>
      ) : (
        <div ref={base} role="radiogroup" aria-label={label} data-pill-base="" className={`${row} bg-track`}>
          {items.map((i) => (
            <button
              key={i.value}
              type="button"
              role="radio"
              aria-checked={i.value === value}
              onClick={() => onChange?.(i.value)}
              className={item(i.value === value)}
              {...mark(i.value === value)}
            >
              {i.icon}{i.label}
            </button>
          ))}
        </div>
      )}
      {overlayLayer}
    </div>
  );
}
