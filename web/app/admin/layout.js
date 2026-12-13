import Link from "next/link";
import { requirePageUser } from "@/lib/auth";
import { openReportsCount } from "@/lib/moderation";
import { PillNavTop, LogoutButton } from "@/components/nav";
import ThemeToggle from "@/components/ThemeToggle";

const LINKS = [
  { href: "/admin", label: "Dashboard", exact: true },
  { href: "/admin/moderation", label: "Moderation" },
  { href: "/admin/data", label: "Data (CRUD)" },
  { href: "/admin/reports", label: "Reports" },
  { href: "/trainers", label: "Marketplace" },
];

// Same layout as before (brand row + nav row), restyled with the tokens
export default async function AdminLayout({ children }) {
  const user = await requirePageUser(["admin"]);
  const openReports = await openReportsCount();
  const links = LINKS.map((l) => (l.href === "/admin/moderation" ? { ...l, badge: openReports } : l));
  return (
    <div className="min-h-dvh">
      <a href="#main" className="skip-link">Skip to content</a>
      <header className="sticky top-0 z-20 border-b border-border bg-bg-header">
        <div className="mx-auto grid max-w-7xl gap-3 px-4 py-3 md:px-10">
          <div className="flex items-center justify-between gap-3">
            <Link href="/admin" className="inline-flex min-h-11 items-center gap-2.5 rounded-xl font-display text-2xl">
              FitCoach <span className="badge bg-cocoa font-sans text-on-cocoa">Admin</span>
            </Link>
            <div className="flex items-center gap-2">
              <span className="hidden text-sm text-muted sm:inline">{user.full_name}</span>
              <ThemeToggle />
              <LogoutButton />
            </div>
          </div>
          <PillNavTop items={links} className="-mx-4 px-4 md:mx-0 md:px-0" />
        </div>
      </header>
      <main id="main" tabIndex={-1} className="mx-auto max-w-7xl px-4 py-7 outline-none md:px-10">{children}</main>
    </div>
  );
}
