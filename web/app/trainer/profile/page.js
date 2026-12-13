import Link from "next/link";
import { requirePageUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { getSettings } from "@/lib/access";
import { getTrainerProfile, getCities, getSpecialties } from "@/lib/data";
import { fmtDate } from "@/lib/format";
import { Card, PageHeader, Empty, Badge, Kicker } from "@/components/ui";
import { ThemeSwitch } from "@/components/ThemeToggle";
import { LogoutButton } from "@/components/nav";
import TrainerCard from "@/components/market/TrainerCard";
import TrainerProfileForm from "@/components/trainer/TrainerProfileForm";
import TransformationUpload from "@/components/trainer/TransformationUpload";
import PasswordForm from "@/components/PasswordForm";
import MyReports from "@/components/moderation/MyReports";
import { myReports } from "@/lib/moderation";
import { ActionButton } from "@/components/api";
import { Icon } from "@/components/icons";

export const metadata = { title: "My public profile" };

export default async function TrainerProfilePage() {
  const user = await requirePageUser(["trainer"]);
  const [{ trainer, reviews, transformations }, cities, specialties, mine, reports, settings] = await Promise.all([
    getTrainerProfile(user.id, { includeHidden: true }),
    getCities(),
    getSpecialties(),
    query("SELECT specialty_id FROM trainer_specialties WHERE trainer_id = $1", [user.id]),
    myReports(user.id),
    getSettings(),
  ]);
  const visible = transformations.find((t) => !t.hidden_at);
  const preview = { ...trainer, id: user.id, distance: null, transformation_id: visible?.id ?? null };

  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader kicker="What clients see when they search" title="My profile"
        action={<Link href={`/trainers/${user.id}`} className="btn-secondary">View public page</Link>} />

      {/* the phone tab bar has no Exercise library tab: it is reached from here */}
      <Link href="/trainer/exercises" className="card flex items-center gap-3 p-4 md:hidden">
        <span className="flex size-10 items-center justify-center rounded-xl bg-surface-sunk text-muted"><Icon name="library" size={20} /></span>
        <span className="min-w-0 flex-1"><span className="block text-[15px] font-bold">Exercise library</span>
          <span className="block text-[13px] text-muted">Shared exercises for your workouts</span></span>
        <Icon name="chevronRight" size={20} className="text-muted" />
      </Link>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="grid gap-5">
          <Card main title="Public profile" className="md:p-7">
            <TrainerProfileForm trainer={trainer} cities={cities} specialties={specialties}
              selected={mine.map((m) => m.specialty_id)} commissionPct={settings.commission_pct} />
          </Card>

          <Card main title="Transformations" className="md:p-7"
            action={<span className="text-[13px] text-muted">Only with the client’s written consent</span>}>
            {transformations.length ? (
              <div className="grid gap-4 sm:grid-cols-2">
                {transformations.map((t) => (
                  <figure key={t.id} className="m-0 rounded-[20px] bg-surface-sunk p-2.5">
                    <div className="grid grid-cols-2 gap-1.5">
                      <img src={`/api/files/transformations/${t.id}/before`} alt="Before" width={300} height={400} loading="lazy" className="aspect-[3/4] w-full rounded-xl bg-track object-cover" />
                      <img src={`/api/files/transformations/${t.id}/after`} alt="After" width={300} height={400} loading="lazy" className="aspect-[3/4] w-full rounded-xl bg-track object-cover" />
                    </div>
                    <figcaption className="mt-2 flex items-start justify-between gap-2 px-1 text-sm">
                      <span className="min-w-0">
                        <b>{t.title}</b>{t.duration_weeks && <span className="text-muted"> · {t.duration_weeks} weeks</span>}
                        {t.hidden_at && <Badge tone="red" className="ml-1">Hidden by a moderator</Badge>}
                      </span>
                      <ActionButton url={`/api/transformations/${t.id}`} method="DELETE" confirm="Delete this transformation?"
                        className="inline-flex min-h-11 items-center px-1 text-[13px] font-semibold text-alert-dark enabled:hover:underline">Delete</ActionButton>
                    </figcaption>
                  </figure>
                ))}
              </div>
            ) : <Empty>Show your best client results here.</Empty>}
            <div className="mt-5"><TransformationUpload /></div>
          </Card>

          <Card title="Change password"><PasswordForm /></Card>
          <section aria-labelledby="my-reports" className="grid gap-2">
            <h2 id="my-reports" className="kicker font-sans">My reports</h2>
            <MyReports reports={reports} />
          </section>
        </div>

        <aside className="grid gap-4 lg:sticky lg:top-24">
          <div>
            <Kicker className="mb-2">Preview</Kicker>
            <div className="rounded-[28px] bg-surface-sunk p-3">
              <TrainerCard t={preview} />
              <p className="px-1.5 pt-2.5 text-[13px] text-muted">Your card in “Find your coach”. Save to update it.</p>
            </div>
          </div>
          <Card title={`Reviews${trainer.rating_count ? ` · ${Number(trainer.rating_avg).toFixed(1)}` : ""}`}>
            {reviews.length ? (
              <ul className="divide-y divide-divider">
                {reviews.slice(0, 3).map((r) => (
                  <li key={r.id} className="py-2.5 text-sm">
                    <p className="flex justify-between gap-2"><b>{r.client_name}</b><span className="font-bold tabular-nums">{Number(r.rating).toFixed(1)}</span></p>
                    {r.comment && <p className="text-text-body">{r.comment}</p>}
                    <p className="text-xs text-muted">{fmtDate(r.created_at)}</p>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted">No reviews yet.</p>}
          </Card>
          <Card title="Appearance">
            <p className="mb-3 text-[13px] text-muted">Auto follows the setting of your phone or computer.</p>
            <ThemeSwitch className="w-full" />
          </Card>
          <LogoutButton className="btn-secondary w-full" />
        </aside>
      </div>
    </div>
  );
}
