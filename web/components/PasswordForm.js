"use client";

import { useId, useState } from "react";
import { api, useAction, ErrorText, formToObject } from "@/components/api";

export default function PasswordForm() {
  const { run, busy, error } = useAction();
  const [done, setDone] = useState(false);
  const id = useId();
  async function onSubmit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    setDone(false);
    if (await run(() => api("/api/auth/password", { method: "PUT", body: formToObject(form) }), { refresh: false })) {
      form.reset();
      setDone(true);
    }
  }
  return (
    <form onSubmit={onSubmit} className="grid items-end gap-3 sm:grid-cols-3">
      <div>
        <label className="label" htmlFor={`${id}-current`}>Current password</label>
        <input id={`${id}-current`} name="current_password" type="password" required className="input" autoComplete="current-password" />
      </div>
      <div>
        <label className="label" htmlFor={`${id}-new`}>New password (min. 8)</label>
        <input id={`${id}-new`} name="new_password" type="password" required minLength={8} className="input" autoComplete="new-password" />
      </div>
      <button className="btn-secondary" disabled={busy}>Change password</button>
      <p role="status" className="text-sm font-semibold text-sage empty:hidden sm:col-span-3">{done ? "Password changed." : ""}</p>
      <div className="sm:col-span-3"><ErrorText error={error} /></div>
    </form>
  );
}
