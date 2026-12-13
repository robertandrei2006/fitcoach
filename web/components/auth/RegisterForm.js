"use client";

import { useId, useState } from "react";
import { api, formToObject, ErrorText } from "@/components/api";
import { GOALS } from "@/lib/format";
import { SegmentedControl } from "@/components/controls";

export default function RegisterForm({ cities }) {
  const [role, setRole] = useState("client");
  const id = useId();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const body = { ...formToObject(e.currentTarget), role };
      const { home } = await api("/api/auth/register", { method: "POST", body });
      window.location.href = home;
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  const cityOptions = cities.map((c) => (
    <option key={c.id} value={c.id}>{c.name} ({c.county})</option>
  ));

  return (
    <form onSubmit={onSubmit} className="card card-main grid gap-4">
      <SegmentedControl
        label="Account type"
        size="sm"
        className="w-full"
        value={role}
        onChange={setRole}
        items={[{ value: "client", label: "I want to train" }, { value: "trainer", label: "I am a trainer" }]}
      />

      <div>
        <label className="label" htmlFor={`${id}-name`}>Full name</label>
        <input id={`${id}-name`} name="full_name" required maxLength={100} className="input" autoComplete="name" />
      </div>
      <div>
        <label className="label" htmlFor={`${id}-email`}>Email</label>
        <input id={`${id}-email`} name="email" type="email" required className="input" autoComplete="email" spellCheck={false} />
      </div>
      <div>
        <label className="label" htmlFor={`${id}-password`}>Password (min. 8 characters)</label>
        <input id={`${id}-password`} name="password" type="password" required minLength={8} className="input" autoComplete="new-password" />
      </div>
      <div>
        <label className="label" htmlFor={`${id}-city`}>City</label>
        <select id={`${id}-city`} name="city_id" className="input" required={role === "trainer"} defaultValue="">
          <option value="">Choose…</option>
          {cityOptions}
        </select>
      </div>

      {role === "client" ? (
        <>
          <div>
            <label className="label" htmlFor={`${id}-goal`}>Main goal</label>
            <select id={`${id}-goal`} name="goal" className="input" defaultValue="lose_fat">
              {Object.entries(GOALS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor={`${id}-sex`}>Sex</label>
              <select id={`${id}-sex`} name="sex" className="input" defaultValue="" autoComplete="sex">
                <option value="">-</option><option value="F">F</option><option value="M">M</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor={`${id}-height`}>Height cm</label>
              <input id={`${id}-height`} name="height_cm" type="number" min={100} max={250} className="input" />
            </div>
            <div className="col-span-2">
              <label className="label" htmlFor={`${id}-born`}>Born</label>
              <input id={`${id}-born`} name="birth_date" type="date" className="input" autoComplete="bday" />
            </div>
          </div>
        </>
      ) : (
        <>
          <div>
            <label className="label" htmlFor={`${id}-headline`}>Headline</label>
            <input id={`${id}-headline`} name="headline" required maxLength={120} placeholder="e.g. Strength coach for beginners" className="input" />
          </div>
          <div>
            <label className="label" htmlFor={`${id}-bio`}>About you</label>
            <textarea id={`${id}-bio`} name="bio" rows={3} className="input" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor={`${id}-price`}>Price / month (RON)</label>
              <input id={`${id}-price`} name="price_monthly" type="number" min={1} step="0.01" required className="input" />
            </div>
            <div>
              <label className="label" htmlFor={`${id}-years`}>Years experience</label>
              <input id={`${id}-years`} name="years_experience" type="number" min={0} max={60} defaultValue={0} className="input" />
            </div>
          </div>
          <div className="flex flex-wrap gap-x-6 text-sm font-semibold">
            <label className="flex min-h-11 items-center gap-2.5"><input type="checkbox" className="size-5" name="offers_online" defaultChecked /> Online</label>
            <label className="flex min-h-11 items-center gap-2.5"><input type="checkbox" className="size-5" name="offers_in_person" /> In person</label>
          </div>
        </>
      )}

      <ErrorText error={error} />
      <button className="btn-primary btn-lg mt-1" disabled={busy}>{busy ? "Creating…" : "Create account"}</button>
    </form>
  );
}
