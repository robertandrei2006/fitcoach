"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/icons";
import BottomBar from "@/components/BottomBar";
import { useSlidingPill, usePendingActive } from "@/components/pill";

const isActive = (pathname, href, exact) => (exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`));

// Floating pill nav at the bottom of the phone screen (client app, trainer on the phone).
// items: [{ href, label, icon, exact?, badge? }]. The active item is a cocoa pill with icon + label;
// the others are 44x44 icon-only links with an aria-label (which also says the unread count).
// On a tap the pill slides to the new tab at once and the other icons glide to their new place.
// className: e.g. "md:hidden" when a layout shows a top nav on wider screens.
// hideOn: regex strings of routes where the nav is hidden (detail screens with their own back button).
export function PillNavBottom({ items, label = "Main", className = "", hideOn = [] }) {
  const pathname = usePathname();
  const [activeHref, onTap] = usePendingActive(items.find((t) => isActive(pathname, t.href, t.exact))?.href);
  const { wrap, base, overlay } = useSlidingPill(activeHref, { flip: true });
  if (hideOn.some((re) => new RegExp(re).test(pathname))) return null;
  const ul = "flex items-center justify-between rounded-full border p-1.5";
  return (
    <BottomBar as="nav"
      aria-label={label}
      className={`pointer-events-none fixed inset-x-0 bottom-0 z-30 mx-auto max-w-lg px-3 pb-[max(20px,env(safe-area-inset-bottom))] min-[380px]:px-[18px] ${className}`}
    >
      {/* pill slide: see components/pill.js */}
      <div ref={wrap} className="pointer-events-auto relative">
        <ul ref={base} data-pill-base="" className={`${ul} border-border bg-surface shadow-float`}>
          {items.map((t) => {
            const active = t.href === activeHref;
            const unread = t.badge > 0 ? `, ${t.badge} unread` : "";
            return (
              <li key={t.href}>
                {active ? (
                  <Link href={t.href} aria-current={isActive(pathname, t.href, t.exact) ? "page" : undefined}
                    onClick={onTap(t.href)} data-pill-item="" data-pill-active=""
                    className="press flex h-11 items-center gap-1.5 rounded-full bg-cocoa px-3 text-[13px] font-bold text-on-cocoa transition min-[380px]:px-3.5">
                    <Icon name={t.icon} size={20} />
                    <span className="pill-label">{t.label}</span>
                    {unread && <span className="sr-only">{unread}</span>}
                  </Link>
                ) : (
                  <Link href={t.href} aria-label={`${t.label}${unread}`} onClick={onTap(t.href)} data-pill-item=""
                    className="press relative flex size-11 items-center justify-center rounded-full text-muted transition hover:text-text">
                    <Icon name={t.icon} size={21} />
                    {t.badge > 0 && <span className="absolute top-[9px] right-[9px] size-2 rounded-full bg-alert" aria-hidden="true" />}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
        {/* the same row in the pill colors, shown only while the pill slides */}
        <div ref={overlay} aria-hidden="true" className={`pill-overlay ${ul} absolute inset-0 border-transparent bg-cocoa text-on-cocoa`}>
          {items.map((t) =>
            t.href === activeHref ? (
              <span key={t.href} data-pill-item="" className="flex h-11 items-center gap-1.5 px-3 text-[13px] font-bold min-[380px]:px-3.5">
                <Icon name={t.icon} size={20} />{t.label}
              </span>
            ) : (
              <span key={t.href} data-pill-item="" className="flex size-11 items-center justify-center"><Icon name={t.icon} size={21} /></span>
            ),
          )}
        </div>
      </div>
    </BottomBar>
  );
}

// Horizontal pill nav for the laptop top bar (trainer). items: [{ href, label, exact?, badge? }].
// Active link = cocoa pill, which slides to the new link (components/pill.js); the badge is a count on
// the alert color.
export function PillNavTop({ items, label = "Main", className = "" }) {
  const pathname = usePathname();
  const [activeHref, onTap] = usePendingActive(items.find((l) => isActive(pathname, l.href, l.exact))?.href);
  const { wrap, base, overlay } = useSlidingPill(activeHref);
  const ul = "flex items-center gap-1 rounded-full border p-[5px] whitespace-nowrap";
  const link = (active) => `flex h-11 items-center gap-[7px] rounded-full px-4 text-sm ${active ? "font-bold" : "font-semibold"}`;
  const badge = (l) =>
    l.badge > 0 && (
      <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-alert px-1.5 text-[11px] font-bold text-on-alert">
        {l.badge}<span className="sr-only"> unread</span>
      </span>
    );
  return (
    <nav aria-label={label} className={`min-w-0 ${className}`}>
      <div ref={wrap} className="relative">
        <ul ref={base} data-pill-base="" className={`${ul} overflow-x-auto border-border bg-surface`}>
          {items.map((l) => {
            const active = l.href === activeHref;
            return (
              <li key={l.href}>
                <Link
                  href={l.href}
                  onClick={onTap(l.href)}
                  aria-current={isActive(pathname, l.href, l.exact) ? "page" : undefined}
                  data-pill-item=""
                  data-pill-active={active ? "" : undefined}
                  className={`press transition ${link(active)} ${active ? "bg-cocoa text-on-cocoa" : "text-text-body hover:bg-bg-header"}`}
                >
                  {l.label}
                  {badge(l)}
                </Link>
              </li>
            );
          })}
        </ul>
        <div ref={overlay} aria-hidden="true" className={`pill-overlay ${ul} absolute inset-0 overflow-hidden border-transparent bg-cocoa text-on-cocoa`}>
          {items.map((l) => (
            <span key={l.href} data-pill-item="" className={link(l.href === activeHref)}>{l.label}{badge(l)}</span>
          ))}
        </div>
      </div>
    </nav>
  );
}

export function LogoutButton({ className = "btn-secondary btn-sm" }) {
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        await fetch("/api/auth/logout", { method: "POST" });
        // full reload: every cached page of the old session is dropped
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.href = "/login";
      }}
    >
      Log out
    </button>
  );
}
