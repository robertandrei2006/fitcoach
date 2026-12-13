"use client";

import { useState } from "react";
import { api, formToObject, ErrorText } from "@/components/api";

export default function LoginForm() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { home } = await api("/api/auth/login", { method: "POST", body: formToObject(e.currentTarget) });
      window.location.href = home; // full reload so every layout sees the new cookie
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="card card-main grid gap-4">
      <div>
        <label className="label" htmlFor="email">Email</label>
        <input id="email" name="email" type="email" autoComplete="email" spellCheck={false} required className="input" />
      </div>
      <div>
        <label className="label" htmlFor="password">Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required className="input" />
      </div>
      <ErrorText error={error} />
      <button className="btn-primary btn-lg mt-1" disabled={busy}>{busy ? "Logging in…" : "Log in"}</button>
    </form>
  );
}
