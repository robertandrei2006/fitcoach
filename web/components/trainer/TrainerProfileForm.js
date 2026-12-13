"use client";

import { useId, useState } from "react";
import { api, useAction, ErrorText } from "@/components/api";
import { Icon } from "@/components/icons";

// A row with a title, a hint and a switch (a native checkbox, so FormData still sees it)
function SwitchRow({ id, name, title, hint, defaultChecked }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <label htmlFor={id} className="min-w-0 cursor-pointer">
        <span className="block text-[15px] font-bold">{title}</span>
        {hint && <span className="block text-[13px] text-muted">{hint}</span>}
      </label>
      <label className="flex min-h-11 min-w-14 cursor-pointer items-center justify-end"><input id={id} type="checkbox" name={name} defaultChecked={defaultChecked} className="switch" /></label>
    </div>
  );
}

// commissionPct: only to show "you get X RON" under the price
export default function TrainerProfileForm({ trainer: t, cities, specialties, selected, commissionPct }) {
  const { run, busy, error } = useAction();
  const id = useId();
  const [price, setPrice] = useState(String(t.price_monthly ?? ""));
  const [bio, setBio] = useState(t.bio ?? "");
  const net = Number(price) > 0 && commissionPct != null ? Math.round(Number(price) * (1 - commissionPct / 100) * 100) / 100 : null;

  function onSubmit(e) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const body = Object.fromEntries(fd.entries());
    body.specialty_ids = fd.getAll("specialty_ids");
    body.offers_online = fd.has("offers_online");
    body.offers_in_person = fd.has("offers_in_person");
    body.accepting_clients = fd.has("accepting_clients");
    run(() => api("/api/trainers/me", { method: "PUT", body }));
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2">
      <div>
        <label className="label" htmlFor={`${id}-name`}>Name</label>
        <input id={`${id}-name`} name="full_name" defaultValue={t.full_name} required maxLength={100} className="input" autoComplete="name" />
      </div>
      <div>
        <label className="label" htmlFor={`${id}-city`}>City</label>
        <select id={`${id}-city`} name="city_id" defaultValue={t.city_id} className="input">
          {cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>
      <div className="sm:col-span-2">
        <label className="label" htmlFor={`${id}-headline`}>Headline</label>
        <input id={`${id}-headline`} name="headline" defaultValue={t.headline} required maxLength={120} className="input" />
        <p className="hint">The line under your name in “Find your coach”.</p>
      </div>
      <div className="sm:col-span-2">
        <label className="label" htmlFor={`${id}-bio`}>About you</label>
        <textarea id={`${id}-bio`} name="bio" rows={4} value={bio} onChange={(e) => setBio(e.target.value)} maxLength={2000} className="input" />
        <p className="hint text-right tabular-nums">{bio.length} / 2000</p>
      </div>
      <fieldset className="sm:col-span-2">
        <legend className="label">Specialties</legend>
        <div className="flex flex-wrap gap-2">
          {specialties.map((s) => (
            <label key={s.id}
              className="flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border-[1.5px] border-border bg-surface-sunk px-3.5 text-[13px] font-bold text-text-body transition has-checked:border-cocoa has-checked:bg-cocoa has-checked:text-on-cocoa has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-mauve">
              <input type="checkbox" name="specialty_ids" value={s.id} defaultChecked={selected.includes(s.id)} className="peer sr-only" />
              <Icon name="plus" size={13} className="peer-checked:hidden" />
              <Icon name="check" size={13} className="hidden peer-checked:block" />
              {s.name}
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <label className="label" htmlFor={`${id}-price`}>Monthly price</label>
        <div className="relative">
          <input id={`${id}-price`} name="price_monthly" type="number" inputMode="decimal" step="0.01" min="1" value={price} onChange={(e) => setPrice(e.target.value)}
            required className="input pr-14 font-semibold tabular-nums" aria-describedby={`${id}-price-hint`} />
          <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-[13px] font-semibold text-muted">RON</span>
        </div>
        <p id={`${id}-price-hint`} className="hint">{net !== null ? `You get ${net} RON per client each month, after the ${commissionPct}% fee.` : "Per client, per month."}</p>
      </div>
      <div>
        <label className="label" htmlFor={`${id}-years`}>Years of experience</label>
        <input id={`${id}-years`} name="years_experience" type="number" inputMode="numeric" min="0" max="60" defaultValue={t.years_experience} className="input tabular-nums" />
      </div>
      <div className="divide-y divide-divider border-t border-divider sm:col-span-2">
        <SwitchRow id={`${id}-accepting`} name="accepting_clients" defaultChecked={t.accepting_clients}
          title="Accepting new clients" hint="Turn off when you are full; your profile stays visible." />
        <SwitchRow id={`${id}-online`} name="offers_online" defaultChecked={t.offers_online} title="Online coaching" />
        <SwitchRow id={`${id}-inperson`} name="offers_in_person" defaultChecked={t.offers_in_person} title="In person" hint="In your city" />
      </div>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <button className="btn-primary" disabled={busy}>{busy ? "Saving…" : "Save changes"}</button>
        <ErrorText error={error} />
      </div>
    </form>
  );
}
