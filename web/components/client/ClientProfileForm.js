"use client";

import { useId } from "react";
import { api, useAction, ErrorText, formToObject } from "@/components/api";
import { GOALS } from "@/lib/format";

export default function ClientProfileForm({ profile, cities }) {
  const { run, busy, error } = useAction();
  const id = useId();
  const onSubmit = (e) => {
    e.preventDefault();
    run(() => api("/api/profile", { method: "PUT", body: formToObject(e.currentTarget) }));
  };
  return (
    <form onSubmit={onSubmit} className="grid grid-cols-2 gap-3">
      <div className="col-span-2">
        <label className="label" htmlFor={`${id}-name`}>Full name</label>
        <input id={`${id}-name`} name="full_name" defaultValue={profile.full_name} required maxLength={100} className="input" autoComplete="name" />
      </div>
      <div>
        <label className="label" htmlFor={`${id}-city`}>City</label>
        <select id={`${id}-city`} name="city_id" defaultValue={profile.city_id ?? ""} className="input">
          <option value="">-</option>
          {cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>
      <div>
        <label className="label" htmlFor={`${id}-goal`}>Goal</label>
        <select id={`${id}-goal`} name="goal" defaultValue={profile.goal} className="input">
          {Object.entries(GOALS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>
      <div>
        <label className="label" htmlFor={`${id}-sex`}>Sex</label>
        <select id={`${id}-sex`} name="sex" defaultValue={profile.sex ?? ""} className="input">
          <option value="">-</option><option value="F">F</option><option value="M">M</option>
        </select>
      </div>
      <div>
        <label className="label" htmlFor={`${id}-height`}>Height (cm)</label>
        <input id={`${id}-height`} name="height_cm" type="number" min={100} max={250} defaultValue={profile.height_cm ?? ""} className="input" />
      </div>
      <div className="col-span-2 sm:col-span-1">
        <label className="label" htmlFor={`${id}-born`}>Birth date</label>
        <input id={`${id}-born`} name="birth_date" type="date" defaultValue={profile.birth_date ?? ""} className="input" autoComplete="bday" />
      </div>
      <div className="col-span-2 flex items-end sm:col-span-1">
        <button className="btn-primary w-full" disabled={busy}>{busy ? "Saving…" : "Save"}</button>
      </div>
      <div className="col-span-2"><ErrorText error={error} /></div>
    </form>
  );
}
