"use client";

import { useId } from "react";
import { api, useAction, ErrorText } from "@/components/api";

const FILE = "mt-1.5 block w-full text-sm text-muted file:mr-3 file:min-h-11 file:cursor-pointer file:rounded-full file:border-[1.5px] file:border-border-strong file:bg-surface file:px-4 file:text-[13px] file:font-bold file:text-text";

export default function TransformationUpload() {
  const { run, busy, error } = useAction();
  const id = useId();
  async function onSubmit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    if (await run(() => api("/api/transformations", { method: "POST", body: new FormData(form) }))) form.reset();
  }
  return (
    <form onSubmit={onSubmit} className="grid gap-3 rounded-[20px] border-[1.5px] border-dashed border-border-strong p-4 sm:grid-cols-2">
      <p className="text-[15px] font-bold sm:col-span-2">Add a transformation</p>
      <input name="title" required maxLength={100} placeholder="Title, e.g. -9 kg in 16 weeks" aria-label="Title" className="input" />
      <input name="duration_weeks" type="number" inputMode="numeric" min="1" max="260" placeholder="Duration (weeks)" aria-label="Duration (weeks)" className="input" />
      <textarea name="description" rows={2} maxLength={1000} placeholder="Description" aria-label="Description" className="input sm:col-span-2" />
      <div>
        <label htmlFor={`${id}-before`} className="label">Before photo</label>
        <input id={`${id}-before`} name="before" type="file" accept="image/*" required className={FILE} />
      </div>
      <div>
        <label htmlFor={`${id}-after`} className="label">After photo</label>
        <input id={`${id}-after`} name="after" type="file" accept="image/*" required className={FILE} />
      </div>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <button className="btn-dark" disabled={busy}>{busy ? "Uploading…" : "Upload"}</button>
        <ErrorText error={error} />
      </div>
    </form>
  );
}
