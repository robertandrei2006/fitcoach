"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, ErrorText } from "@/components/api";
import { money } from "@/lib/format";
import { Icon } from "@/components/icons";

// Simulated checkout: no card details are collected. The server creates the
// subscription and the first payment (with the platform commission) in one transaction.
export default function Checkout({ trainer, toolsPrice, currency, hasActive, currentType }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function pay(body, label) {
    const warn = hasActive ? "\n\nYour current subscription will be cancelled." : "";
    if (!window.confirm(`Confirm simulated payment for: ${label}?${warn}`)) return;
    setBusy(true);
    setError("");
    try {
      await api("/api/subscriptions", { method: "POST", body });
      router.push("/client");
      router.refresh();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <section className="card grid gap-3">
      <h2 className="text-[19px]">{hasActive ? "Change plan" : "Choose a plan"}</h2>
      {trainer && (
        <div className="hero p-4">
          <p className="font-bold">Coaching with {trainer.full_name}</p>
          <p className="text-sm text-on-hero-muted">{trainer.headline}</p>
          <ul className="mt-2 grid gap-1 text-sm text-on-hero-muted">
            {["Personal workouts and calorie goals", "Check-ins and progress review", "All tracking tools"].map((f) => (
              <li key={f} className="flex items-center gap-2"><Icon name="check" size={16} className="text-hero-kicker" />{f}</li>
            ))}
          </ul>
          <button className="btn btn-lg mt-3 w-full bg-peach text-hero hover:brightness-105" disabled={busy || !trainer.accepting_clients}
            onClick={() => pay({ type: "WITH_TRAINER", trainer_id: trainer.id }, `${trainer.full_name}, ${money(trainer.price_monthly, currency)}/month`)}>
            Pay {money(trainer.price_monthly, currency)} / month
          </button>
        </div>
      )}
      {currentType !== "TOOLS_ONLY" && (
        <div className="rounded-2xl border-[1.5px] border-border p-4">
          <p className="font-bold">Tools only</p>
          <p className="text-sm text-muted">Calorie tracker, your own workouts, weight and photo tracking - without a trainer.</p>
          <button className="btn-secondary mt-3 w-full" disabled={busy}
            onClick={() => pay({ type: "TOOLS_ONLY" }, `Tools only, ${money(toolsPrice, currency)}/month`)}>
            Pay {money(toolsPrice, currency)} / month
          </button>
        </div>
      )}
      <p className="flex items-start gap-2 text-xs text-muted"><Icon name="lock" size={14} className="mt-px" /> Payments are simulated in this project: no card details are requested or stored.</p>
      <ErrorText error={error} />
    </section>
  );
}
