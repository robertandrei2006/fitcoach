"use client";

import { useState } from "react";
import { api, useAction, ErrorText } from "@/components/api";
import { Icon } from "@/components/icons";

export default function ReviewForm({ trainerId, existing }) {
  const [rating, setRating] = useState(existing?.rating ?? 5);
  const { run, busy, error } = useAction();

  async function onSubmit(e) {
    e.preventDefault();
    const comment = new FormData(e.currentTarget).get("comment");
    await run(() => api("/api/reviews", { method: "POST", body: { trainer_id: trainerId, rating, comment } }));
  }

  return (
    <form onSubmit={onSubmit} className="card grid gap-3">
      <p className="text-[15px] font-bold">{existing ? "Update your review" : "Write a review"}</p>
      <div className="-ml-2 flex" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" onClick={() => setRating(n)} aria-label={`${n} ${n === 1 ? "star" : "stars"}`}
            role="radio" aria-checked={n === rating} tabIndex={n === rating ? 0 : -1}
            onKeyDown={(e) => {
              // radio group keyboard pattern: arrows move the choice, only the checked star is in the Tab order
              const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
              if (!step) return;
              e.preventDefault();
              const next = Math.min(5, Math.max(1, rating + step));
              setRating(next);
              e.currentTarget.parentElement.children[next - 1].focus();
            }}
            className={`flex size-11 items-center justify-center rounded-xl ${n <= rating ? "text-carbs" : "text-border-strong"}`}><Icon name="star" size={26} /></button>
        ))}
      </div>
      <textarea name="comment" rows={3} maxLength={1000} defaultValue={existing?.comment ?? ""} className="input" placeholder="How was your experience?" aria-label="Comment" />
      <button className="btn-primary justify-self-start" disabled={busy}>{existing ? "Update review" : "Publish review"}</button>
      <ErrorText error={error} />
    </form>
  );
}
