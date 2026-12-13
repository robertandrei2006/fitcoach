"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

// fetch() wrapper for our JSON API: throws an Error with the server message.
export async function api(url, { method = "GET", body } = {}) {
  const isForm = typeof FormData !== "undefined" && body instanceof FormData;
  const res = await fetch(url, {
    method,
    headers: body && !isForm ? { "Content-Type": "application/json" } : undefined,
    body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

// Runs an API call, tracks "busy" and "error", then refreshes the server data.
//   const { run, busy, error } = useAction();
//   run(() => api('/api/x', { method: 'POST', body }))
export function useAction() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function run(fn, { refresh = true } = {}) {
    setBusy(true);
    setError("");
    try {
      const result = await fn();
      if (refresh) router.refresh();
      return result;
    } catch (err) {
      setError(err.message);
      return undefined;
    } finally {
      setBusy(false);
    }
  }

  return { run, busy, error, setError };
}

// Converts a <form> into a plain object
export function formToObject(form) {
  return Object.fromEntries(new FormData(form).entries());
}

export function ErrorText({ error }) {
  if (!error) return null;
  return <p role="alert" className="mt-2 rounded-xl bg-alert-soft px-3.5 py-2.5 text-sm font-semibold text-alert-dark">{error}</p>;
}

// A button that calls the API (optionally after a confirmation)
// redirectTo: page to open after success (usable from server components)
// wrapClassName: classes for the wrapper (e.g. "flex-1" to stretch the button in a flex row)
export function ActionButton({ url, method = "POST", body, confirm, className = "btn-secondary btn-sm", wrapClassName = "", children, onDone, redirectTo }) {
  const { run, busy, error } = useAction();
  return (
    <span className={`inline-flex flex-col ${wrapClassName}`}>
      <button
        type="button"
        className={className}
        disabled={busy}
        onClick={async () => {
          if (confirm && !window.confirm(confirm)) return;
          const res = await run(() => api(url, { method, body }), { refresh: !redirectTo });
          if (res === undefined) return;
          if (redirectTo) window.location.href = redirectTo;
          else if (onDone) onDone(res);
        }}
      >
        {children}{busy && "…"}
      </button>
      {error && <span role="alert" className="mt-1 max-w-56 text-xs font-semibold text-alert-dark">{error}</span>}
    </span>
  );
}
