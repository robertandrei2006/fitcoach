import BottomBar from "@/components/BottomBar";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getUser } from "@/lib/auth";
import { queryOne } from "@/lib/db";
import { getTrainerProfile } from "@/lib/data";
import { fmtDate } from "@/lib/format";
import { Avatar, Stars, Badge, Empty, Kicker } from "@/components/ui";
import { Icon } from "@/components/icons";
import { price } from "@/components/market/TrainerCard";
import ReviewForm from "@/components/market/ReviewForm";
import { ActionButton } from "@/components/api";
import ReportButton from "@/components/moderation/ReportButton";

export async function generateMetadata({ params }) {
  const id = Number((await params).id);
  const t = Number.isInteger(id) ? await queryOne("SELECT full_name FROM users WHERE id = $1", [id]) : null;
  return { title: t?.full_name ?? "Trainer" };
}

export default async function TrainerProfilePage({ params }) {
  const id = Number((await params).id);
  const data = Number.isInteger(id) ? await getTrainerProfile(id) : null;
  if (!data || !data.trainer.is_active) notFound();
  const { trainer: t, reviews, transformations } = data;

  const user = await getUser();
  const canReport = user && user.role !== "admin";
  let relation = null; // for a logged-in client: current trainer? ever subscribed? own review?
  if (user?.role === "client") {
    relation = await queryOne(
      `SELECT bool_or(status = 'active') AS is_current, count(*) > 0 AS ever,
              (SELECT row_to_json(r) FROM reviews r WHERE r.client_id = $1 AND r.trainer_id = $2) AS my_review
       FROM subscriptions WHERE client_id = $1 AND trainer_id = $2`,
      [user.id, id]
    );
  }

  const action = relation?.is_current ? (
    <Badge tone="green" className="px-4 py-2 text-[13px]">Your trainer</Badge>
  ) : user?.role === "client" ? (
    t.accepting_clients
      ? <Link href={`/client/plan?trainer=${t.user_id}`} className="btn-primary btn-lg">Subscribe</Link>
      : <Badge className="px-4 py-2 text-[13px]">Not accepting clients</Badge>
  ) : !user ? (
    <Link href="/register" className="btn-primary btn-lg">Join to subscribe</Link>
  ) : null;

  return (
    <div className="grid gap-5">
      {/* Identity */}
      <div className="flex items-center gap-4">
        <Avatar name={t.full_name} size={88} tone="cocoa" shape="tile" />
        <div className="min-w-0 flex-1">
          <h1 className="text-[28px] leading-tight tracking-[-0.4px] wrap-anywhere">{t.full_name}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[13px] text-muted">
            <Stars value={t.rating_avg} count={t.rating_count} compact />
            <span>· {t.city}</span>
          </p>
        </div>
      </div>
      {t.headline && <p className="text-[15px] font-semibold">{t.headline}</p>}
      {t.bio && <p className="-mt-2 whitespace-pre-line text-[15px] leading-relaxed text-text-body wrap-anywhere">{t.bio}</p>}

      <ul className="flex flex-wrap gap-2" aria-label="Specialties and training modes">
        {t.specialties.map((s) => <li key={s} className="chip min-h-[34px] cursor-default">{s}</li>)}
        {t.offers_online && <li className="chip min-h-[34px] cursor-default">Online</li>}
        {t.offers_in_person && <li className="chip min-h-[34px] cursor-default">In person · {t.city}</li>}
      </ul>

      <div className="grid grid-cols-3 gap-2.5 text-center">
        <div className="card px-2 py-3"><p className="font-display text-[22px] tabular-nums">{t.years_experience}</p><p className="text-xs font-semibold text-muted">years</p></div>
        <div className="card px-2 py-3"><p className="font-display text-[22px] tabular-nums">{t.active_clients}</p><p className="text-xs font-semibold text-muted">clients</p></div>
        <div className="card px-2 py-3"><p className="truncate pt-1.5 text-[15px] font-bold leading-7">{t.city}</p><p className="truncate text-xs font-semibold text-muted">{t.county}</p></div>
      </div>

      {/* Transformations */}
      <section aria-labelledby="transformations" className="grid gap-2.5">
        <Kicker><span id="transformations">Transformations ({transformations.length})</span></Kicker>
        {transformations.length ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {transformations.map((tr) => (
              <figure key={tr.id} className="card m-0 p-2.5">
                <div className="grid grid-cols-2 gap-1.5">
                  <img src={`/api/files/transformations/${tr.id}/before`} alt="Before" loading="lazy" width={300} height={400} className="aspect-[3/4] w-full rounded-2xl bg-track object-cover" />
                  <img src={`/api/files/transformations/${tr.id}/after`} alt="After" loading="lazy" width={300} height={400} className="aspect-[3/4] w-full rounded-2xl bg-track object-cover" />
                </div>
                <figcaption className="px-1 pb-1 pt-2.5 text-[13px]">
                  <b className="text-sm">{tr.title}</b>{tr.duration_weeks && <span className="text-muted"> · {tr.duration_weeks} weeks</span>}
                  {tr.description && <p className="text-text-body">{tr.description}</p>}
                  {canReport && user.id !== t.user_id && <ReportButton targetType="transformation" targetId={tr.id} />}
                </figcaption>
              </figure>
            ))}
          </div>
        ) : <Empty>No transformations posted yet.</Empty>}
      </section>

      {/* Reviews */}
      <section aria-labelledby="reviews" className="grid gap-2.5">
        <Kicker><span id="reviews">Reviews ({reviews.length})</span></Kicker>
        {relation?.ever && <ReviewForm trainerId={t.user_id} existing={relation.my_review} />}
        {reviews.length ? (
          <ul className="grid gap-2.5">
            {reviews.map((r) => (
              <li key={r.id} className="card p-4">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-sm font-bold">{r.client_name}</span>
                  <span className="flex items-center gap-1 text-sm font-bold">
                    <Icon name="star" size={13} className="text-carbs" />{Number(r.rating).toFixed(1)}
                  </span>
                </div>
                {r.comment && <p className="mt-1 text-sm leading-relaxed text-text-body wrap-anywhere">{r.comment}</p>}
                <div className="mt-1 flex flex-wrap items-center gap-x-3 text-xs text-muted">
                  <span>{fmtDate(r.created_at, { day: "numeric", month: "short", year: "numeric" })}</span>
                  {canReport && user.id !== r.client_id && <ReportButton targetType="review" targetId={r.id} />}
                  {(user?.id === r.client_id || user?.role === "admin") && (
                    <ActionButton url={`/api/reviews/${r.id}`} method="DELETE" confirm="Delete this review?" className="btn-danger btn-sm">Delete</ActionButton>
                  )}
                </div>
              </li>
            ))}
          </ul>
        ) : <Empty>No reviews yet.</Empty>}
      </section>

      {canReport && user.id !== t.user_id && (
        <div className="text-center"><ReportButton targetType="user" targetId={t.user_id} label="Report profile" /></div>
      )}

      {/* Floating price bar */}
      <BottomBar className="pointer-events-none fixed inset-x-0 bottom-0 z-30 mx-auto max-w-3xl px-4 pb-[max(20px,env(safe-area-inset-bottom))] min-[380px]:px-[18px]">
        <div className="pointer-events-auto flex items-center justify-between gap-3 rounded-[26px] border border-border bg-surface py-2.5 pl-5 pr-2.5 shadow-float">
          <div className="min-w-0">
            <p className="font-display text-[24px] leading-tight tabular-nums">{price(t.price_monthly)} RON</p>
            <p className="text-xs text-muted">per month · workouts, goals and check-ins</p>
          </div>
          {action}
        </div>
      </BottomBar>
    </div>
  );
}
