import Link from "next/link";
import ThemeToggle from "@/components/ThemeToggle";

// Frame shared by the landing, login and register pages: brand + theme switch on top,
// then a narrow centered column (phone-first, same look on the laptop).
export default function AuthShell({ children, wide = false }) {
  return (
    <div className={`mx-auto flex min-h-dvh w-full flex-col px-6 pt-6 pb-10 ${wide ? "max-w-[480px]" : "max-w-[440px]"}`}>
      <a href="#main" className="skip-link">Skip to content</a>
      <header className="flex items-center justify-between gap-3">
        <Link href="/" className="-ml-1 flex min-h-11 items-center gap-2.5 rounded-xl px-1 font-display text-[22px]">
          <img src="/icon.svg" alt="" width={32} height={32} className="size-8" />
          FitCoach
        </Link>
        <ThemeToggle />
      </header>
      <main id="main" tabIndex={-1} className="flex flex-1 flex-col justify-center py-8 outline-none">
        {children}
      </main>
    </div>
  );
}
