import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser, HOME_BY_ROLE } from "@/lib/auth";
import AuthShell from "@/components/auth/AuthShell";
import { Icon } from "@/components/icons";

const FEATURES = [
  { icon: "search", text: "Find a personal trainer near you or online" },
  { icon: "dumbbell", text: "Log every set and every meal" },
  { icon: "progress", text: "Track your weight and send check-in photos" },
];

export default async function Home() {
  const user = await getUser();
  if (user) redirect(HOME_BY_ROLE[user.role]);

  return (
    <AuthShell>
      <section className="hero card-main rounded-[28px] p-7">
        <p className="kicker mb-3">Coaching · workouts · nutrition</p>
        <h1 className="text-[32px] leading-[1.15] tracking-[-0.5px] text-on-hero">
          Your trainer, your workouts and your calories in one place.
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-on-hero-muted">
          Trainers see all the stats of their clients, so every plan is built on real numbers.
        </p>
      </section>

      <ul className="mt-5 grid gap-1 rounded-[22px] bg-surface p-2">
        {FEATURES.map((f) => (
          <li key={f.icon} className="flex items-center gap-3 rounded-2xl px-2.5 py-2 text-sm font-semibold">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-[14px] bg-surface-sunk text-muted">
              <Icon name={f.icon} size={20} />
            </span>
            {f.text}
          </li>
        ))}
      </ul>

      <div className="mt-6 grid gap-3">
        <Link href="/register" className="btn-primary btn-lg">Create an account</Link>
        <Link href="/login" className="btn-secondary btn-lg">Log in</Link>
        <Link href="/trainers" className="link mx-auto flex min-h-11 items-center px-2 text-sm">
          Browse trainers <Icon name="chevronRight" size={16} className="ml-0.5" />
        </Link>
      </div>
    </AuthShell>
  );
}
