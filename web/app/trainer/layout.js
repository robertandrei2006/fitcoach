import Link from "next/link";
import { requirePageUser } from "@/lib/auth";
import { unreadTotal } from "@/lib/chat";
import { PillNavTop, PillNavBottom, LogoutButton } from "@/components/nav";
import { ThemeSwitch } from "@/components/ThemeToggle";
import { Avatar } from "@/components/ui";

const LINKS = [
  { href: "/trainer", label: "Clients", exact: true },
  { href: "/trainer/chat", label: "Messages" },
  { href: "/trainer/earnings", label: "Earnings" },
  { href: "/trainer/exercises", label: "Exercise library" },
  { href: "/trainer/profile", label: "My profile" },
];

// Phone (below 768 px): no header, a floating pill tab bar instead (the theme switch is on My profile)
const TABS = [
  { href: "/trainer", label: "Clients", icon: "clients", exact: true },
  { href: "/trainer/chat", label: "Messages", icon: "chat" },
  { href: "/trainer/earnings", label: "Earnings", icon: "earnings" },
  { href: "/trainer/profile", label: "Profile", icon: "user" },
];
// Detail screens have a back button and their own bottom action bar instead of the tab bar
const HIDE_NAV_ON = ["^/trainer/clients/\\d+", "^/trainer/workouts/", "^/trainer/chat/\\d+"];

// Avatar menu (top right): name, theme switch, log out. A <details> dropdown, no JS needed to open it.
function AccountMenu({ user }) {
  return (
    <details className="menu relative ml-auto shrink-0">
      <summary className="flex size-11 cursor-pointer items-center justify-center rounded-full" aria-label="Account menu">
        <Avatar name={user.full_name} size={42} tone="cocoa" />
      </summary>
      <div className="absolute right-0 top-[52px] z-40 grid w-72 gap-3 rounded-[22px] border border-border bg-surface p-4 shadow-float">
        <div>
          <p className="text-sm font-bold">{user.full_name}</p>
          <p className="truncate text-xs text-muted">{user.email}</p>
        </div>
        <div>
          <p className="kicker mb-1.5">Theme</p>
          <ThemeSwitch className="w-full" />
        </div>
        <LogoutButton className="btn-secondary w-full" />
      </div>
    </details>
  );
}

export default async function TrainerLayout({ children }) {
  const user = await requirePageUser(["trainer"]);
  const unread = await unreadTotal(user);
  const links = LINKS.map((l) => (l.href === "/trainer/chat" ? { ...l, badge: unread } : l));
  const tabs = TABS.map((t) => (t.href === "/trainer/chat" ? { ...t, badge: unread } : t));
  return (
    <div className="min-h-[calc(100dvh-var(--fc-bottom-bar,0px))]">
      <a href="#main" className="skip-link">Skip to content</a>
      <header className="sticky top-0 z-30 hidden border-b border-border bg-bg-header md:block">
        <div className="mx-auto flex max-w-[1280px] items-center gap-6 px-4 py-3.5 md:px-10">
          <Link href="/trainer" className="inline-flex min-h-11 shrink-0 items-center rounded-xl font-display text-2xl">FitCoach</Link>
          <PillNavTop items={links} className="max-w-[660px] flex-1" />
          <AccountMenu user={user} />
        </div>
      </header>
      <main id="main" tabIndex={-1} className="mx-auto max-w-[1280px] px-4 pt-7 pb-10 outline-none min-[380px]:px-6 md:px-10 md:pt-8 md:pb-12">{children}</main>
      <PillNavBottom items={tabs} hideOn={HIDE_NAV_ON} className="md:hidden" />
    </div>
  );
}
