import Link from "next/link";
import { initials } from "@/lib/format";
import { Icon } from "@/components/icons";
import BottomBar from "@/components/BottomBar";

// Small presentational components (no state, usable in server components).
// Interactive ones (Toggle, SegmentedControl) are in components/controls.js.
// Colors come only from the tokens in app/globals.css, so both themes work.

export function Kicker({ children, className = "" }) {
  return <p className={`kicker ${className}`}>{children}</p>;
}

export function PageHeader({ title, subtitle, kicker, action }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        {kicker && <Kicker className="mb-1">{kicker}</Kicker>}
        <h1 className="text-[32px] leading-tight tracking-[-0.5px] lg:text-[40px]">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

// main = the one card of a screen that gets the soft shadow
export function Card({ title, action, children, main = false, className = "" }) {
  return (
    <section className={`card ${main ? "card-main" : ""} ${className}`}>
      {(title || action) && (
        <div className="mb-3 flex items-center justify-between gap-2">
          {title && <h2 className="text-[19px] leading-snug">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

// Cocoa card with a peach kicker ("TODAY · 18:00")
export function HeroCard({ kicker, children, className = "" }) {
  return (
    <section className={`hero ${className}`}>
      {kicker && <Kicker className="mb-1">{kicker}</Kicker>}
      {children}
    </section>
  );
}

const BUTTON_VARIANTS = {
  primary: "btn-primary",
  dark: "btn-dark",
  outline: "btn-secondary",
  dashed: "btn-dashed",
  danger: "btn-danger",
};
const BUTTON_SIZES = { sm: "btn-sm", md: "", lg: "btn-lg" };

// <Button> renders a <button>, or a <Link> when href is given.
export function Button({ variant = "primary", size = "md", href, icon, className = "", children, ...props }) {
  const cls = `${BUTTON_VARIANTS[variant]} ${BUTTON_SIZES[size]} ${className}`;
  const content = <>{icon && <Icon name={icon} size={18} />}{children}</>;
  if (href) return <Link href={href} className={cls} {...props}>{content}</Link>;
  return <button type="button" className={cls} {...props}>{content}</button>;
}

// Status chip (small, filled). For filter chips use <Chip>.
const BADGE_TONES = {
  green: "bg-sage-soft text-sage",
  mauve: "bg-mauve-soft text-mauve-dark",
  gray: "bg-surface-sunk text-muted",
  red: "bg-alert-soft text-alert-dark",
  dark: "bg-cocoa text-on-cocoa",
  peach: "bg-peach-50 text-peach-700",
  amber: "bg-amber-50 text-amber-700",
  blue: "bg-sky-50 text-sky-700",
  violet: "bg-violet-50 text-violet-700",
};

export function Badge({ tone = "gray", children, className = "" }) {
  return <span className={`badge ${BADGE_TONES[tone]} ${className}`}>{children}</span>;
}

export const STATUS_TONE = { done: "green", planned: "blue", skipped: "gray", active: "green", cancelled: "gray", expired: "amber" };

// Filter chip: a 34 px pill in a 44 px touch area (see .chip in globals.css), either a link (href) or a
// toggle button (pressed).
// Active = cocoa, inactive = outlined.
export function Chip({ href, pressed, active, children, className = "", ...props }) {
  const on = active ?? pressed;
  const cls = `chip ${on ? "chip-active" : ""} ${className}`;
  if (href) return <Link href={href} className={cls} aria-current={on ? "page" : undefined} {...props}>{children}</Link>;
  return <button type="button" className={cls} aria-pressed={!!on} {...props}>{children}</button>;
}

// Label + input + hint. Pass the input's props; as="select" / "textarea" for the others.
export function Field({ id, label, hint, as = "input", className = "", children, ...props }) {
  const Tag = as;
  return (
    <div className={className}>
      {label && <label className="label" htmlFor={id}>{label}</label>}
      {as === "select" ? (
        <Tag id={id} className="input" {...props}>{children}</Tag>
      ) : (
        <Tag id={id} className="input" {...props} />
      )}
      {hint && <p className="hint">{hint}</p>}
    </div>
  );
}

export function Input({ className = "", ...props }) {
  return <input className={`input ${className}`} {...props} />;
}

const STAT_TONES = { default: "text-muted", good: "text-sage", warn: "text-amber-700", bad: "text-alert-dark", accent: "text-mauve" };

// Small card with a label, a big Fraunces number and a hint ("Weight 59.2 kg, −3.6 kg in 8 weeks").
// tone colors the hint (or the value, for the older <Stat> calls without a hint).
// tone "hero": the dark cocoa tile (main number of a page). size "lg": bigger number, for laptop rows.
export function StatTile({ label, value, unit, hint, tone = "default", size, className = "" }) {
  const hero = tone === "hero";
  const big = size === "lg";
  return (
    <div className={`${hero ? "card bg-hero text-on-hero" : "card"} flex flex-col gap-1 ${big ? "card-main p-5 md:px-[22px] md:py-6" : "p-4"} ${className}`}>
      <p className={`${big ? "text-[13px]" : "text-xs"} font-semibold ${hero ? "text-hero-kicker" : "text-muted"}`}>{label}</p>
      <p className={`font-display tabular-nums ${big ? "text-[34px] leading-tight md:text-[40px]" : "text-2xl"} ${!hint && !hero && tone !== "default" ? STAT_TONES[tone] : ""}`}>
        {value}
        {unit && <span className={`font-sans text-[13px] ${hero ? "text-on-hero-muted" : "text-muted"}`}> {unit}</span>}
      </p>
      {hint && <p className={`text-xs font-semibold ${hero ? "text-on-hero-muted" : STAT_TONES[tone]}`}>{hint}</p>}
    </div>
  );
}

// Older name, still used by pages not restyled yet
export const Stat = StatTile;

export function Empty({ children, action }) {
  return (
    <div className="rounded-[20px] border-[1.5px] border-dashed border-border-strong p-6 text-center text-sm text-muted">
      <p>{children}</p>
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

const AVATAR_TONES = [
  "bg-avatar-1 text-on-avatar-1",
  "bg-avatar-2 text-on-avatar-2",
  "bg-avatar-3 text-on-avatar-3",
  "bg-avatar-4 text-on-avatar-4",
];

// Same name, same color: a tiny hash of the name picks one of the 4 soft pairs.
function avatarTone(name = "") {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_TONES[h % AVATAR_TONES.length];
}

// tone="cocoa" = the trainer tile (cocoa with peach initials); shape="tile" = rounded square
export function Avatar({ name, size = 40, tone, shape = "circle" }) {
  const colors = tone === "cocoa" ? "bg-hero text-hero-kicker" : avatarTone(name);
  return (
    <div
      className={`flex shrink-0 items-center justify-center font-bold ${colors}`}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.34), borderRadius: shape === "tile" ? size * 0.32 : 999 }}
      aria-hidden="true"
    >
      {initials(name)}
    </div>
  );
}

// compact: one star + "4.8 (4)" (lists); otherwise five stars
export function Stars({ value, count, compact = false }) {
  const v = Number(value ?? 0);
  const full = Math.round(v);
  if (compact) {
    return (
      <span className="inline-flex items-center gap-1">
        <Icon name="star" size={13} className="text-carbs" />
        <span className="font-bold text-text">{count ? v.toFixed(1) : "New"}</span>
        {count > 0 && <span>({count})</span>}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-sm">
      <span className="inline-flex" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((i) => (
          <Icon key={i} name="star" size={14} className={i < full ? "text-carbs" : "text-track"} />
        ))}
      </span>
      <span className="font-bold">{count ? v.toFixed(1) : "New"}</span>
      {count > 0 && <span className="text-muted">({count})</span>}
    </span>
  );
}

export function Locked({ title = "This feature needs a subscription" }) {
  return (
    <div className="card card-main text-center">
      <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-2xl bg-surface-sunk text-muted">
        <Icon name="lock" size={22} />
      </div>
      <h2 className="text-[19px]">{title}</h2>
      <p className="mt-1 text-sm text-muted">
        Subscribe to a trainer, or choose the tools-only plan, to unlock the calorie tracker, workouts and progress tracking.
      </p>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        <Link href="/client/discover" className="btn-primary">Find a trainer</Link>
        <Link href="/client/plan" className="btn-secondary">See plans</Link>
      </div>
    </div>
  );
}

// Phone-only round back button for detail screens (the laptop shows a breadcrumb instead)
export function BackButton({ href, label = "Back", className = "" }) {
  return (
    <Link href={href} className={`icon-btn bg-surface shadow-card md:hidden ${className}`} aria-label={label}>
      <Icon name="chevronLeft" size={20} />
    </Link>
  );
}

// Phone-only bottom action bar of a detail screen (where the tab bar is hidden). The space below the
// page content is added automatically (BottomBar → --fc-bottom-bar).
export function ActionBar({ children, label = "Actions" }) {
  return (
    <BottomBar role="region" aria-label={label}
      className="fixed inset-x-0 bottom-0 z-30 flex gap-2.5 border-t border-border bg-bg-header/95 px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] backdrop-blur md:hidden [&>*]:flex-1">
      {children}
    </BottomBar>
  );
}
