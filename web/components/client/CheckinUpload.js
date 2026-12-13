"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, ErrorText } from "@/components/api";
import { Icon } from "@/components/icons";

const POSES = [["front", "Front"], ["side", "Side"], ["back", "Back"]];

// New check-in: up to 3 photos (on a phone the camera opens), weight and a note.
// With a trainer, the check-in appears automatically in the chat (database trigger).
export default function CheckinUpload({ hasTrainer }) {
  const router = useRouter();
  const [previews, setPreviews] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(null);

  async function onSubmit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    setError("");
    try {
      const res = await api("/api/checkins", { method: "POST", body: new FormData(form) });
      form.reset();
      setPreviews({});
      setSent(res);
      router.refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-3">
      <div className="grid grid-cols-3 gap-2">
        {POSES.map(([pose, label]) => (
          <label key={pose} className="relative flex aspect-[3/4] cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-2xl bg-track text-[13px] font-semibold text-text-body outline-mauve focus-within:outline-2 focus-within:outline-offset-2">
            {previews[pose] ? (
              <img src={previews[pose]} alt={`${label} preview`} className="absolute inset-0 h-full w-full object-cover" />
            ) : (
              <><Icon name="camera" size={22} className="text-muted" />{label}</>
            )}
            <input name={`photo_${pose}`} type="file" accept="image/*" capture="environment" className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                setPreviews((p) => ({ ...p, [pose]: f ? URL.createObjectURL(f) : null }));
              }} />
          </label>
        ))}
      </div>
      <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-2">
        <input name="weight_kg" type="number" step="0.1" min="30" max="300" placeholder="kg" aria-label="Weight (kg)" className="input" inputMode="decimal" />
        <input name="note" maxLength={500} placeholder="How was your week?" aria-label="Note" className="input" />
      </div>
      <button className="btn-primary" disabled={busy}>{busy ? "Sending…" : hasTrainer ? "Send check-in to my trainer" : "Save check-in"}</button>
      <div role="status">
        {sent && (
          <p className="flex flex-wrap items-center gap-1.5 rounded-xl bg-sage-soft px-3 py-2.5 text-sm font-semibold text-sage">
            <Icon name="check" size={16} /> Check-in saved{sent.conversation_id ? " and sent in the chat." : "."}{" "}
            {sent.conversation_id && <Link href="/client/chat" className="font-semibold underline">Open chat</Link>}
          </p>
        )}
      </div>
      <ErrorText error={error} />
    </form>
  );
}
