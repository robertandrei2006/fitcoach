import Link from "next/link";
import { getUser, HOME_BY_ROLE } from "@/lib/auth";
import ThemeToggle from "@/components/ThemeToggle";
import { Icon } from "@/components/icons";

// Public marketplace pages (browse trainers, trainer profile).
// A logged-in client gets the round back button of the mockup (back to "Find your coach");
// everybody else gets the brand and the log in / register buttons.
export default async function TrainersLayout({ children }) {
  const user = await getUser();
  return (
    <div className="mx-auto min-h-[calc(100dvh-var(--fc-bottom-bar,0px))] max-w-3xl px-4 pb-16 min-[380px]:px-6">
      <a href="#main" className="skip-link">Skip to content</a>
      <header className="flex items-center justify-between gap-2 pb-4 pt-6">
        {user?.role === "client" ? (
          <Link href="/client/discover" className="icon-btn bg-surface text-text" aria-label="Back to coaches">
            <Icon name="chevronLeft" size={22} />
          </Link>
        ) : (
          <Link href="/" className="-ml-1 flex min-h-11 items-center gap-2.5 rounded-xl px-1 font-display text-[22px]">
            <img src="/icon.svg" alt="" width={32} height={32} className="size-8" /> FitCoach
          </Link>
        )}
        <span className="flex items-center gap-2">
          <ThemeToggle />
          {user ? (
            user.role !== "client" && <Link href={HOME_BY_ROLE[user.role]} className="btn-secondary btn-sm">Back to my app</Link>
          ) : (
            <>
              <Link href="/login" className="btn-secondary btn-sm">Log in</Link>
              <Link href="/register" className="btn-primary btn-sm hidden min-[380px]:inline-flex">Register</Link>
            </>
          )}
        </span>
      </header>
      <main id="main" tabIndex={-1} className="outline-none">{children}</main>
    </div>
  );
}
