"use client";

import { useId } from "react";
import { api, useAction, ErrorText, formToObject } from "@/components/api";

export default function SettingsForm({ settings }) {
  const { run, busy, error } = useAction();
  const id = useId();
  return (
    <form className="grid gap-3 sm:grid-cols-3" onSubmit={(e) => {
      e.preventDefault();
      run(() => api("/api/admin/settings", { method: "PUT", body: formToObject(e.currentTarget) }));
    }}>
      <div>
        <label className="label" htmlFor={`${id}-commission`}>Commission %</label>
        <input id={`${id}-commission`} name="commission_pct" type="number" step="0.01" min="0" max="100" defaultValue={settings.commission_pct} className="input" required />
      </div>
      <div>
        <label className="label" htmlFor={`${id}-tools`}>Tools-only price ({settings.currency})</label>
        <input id={`${id}-tools`} name="tools_only_price" type="number" step="0.01" min="1" defaultValue={settings.tools_only_price} className="input" required />
      </div>
      <div className="flex items-end"><button className="btn-primary w-full" disabled={busy}>Save</button></div>
      <p className="text-xs text-muted sm:col-span-3">Changing the commission does not change past payments: each payment stores its own percentage.</p>
      <div className="sm:col-span-3"><ErrorText error={error} /></div>
    </form>
  );
}
