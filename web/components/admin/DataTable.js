"use client";

import { useState } from "react";
import { api, useAction, ErrorText } from "@/components/api";
import Modal from "@/components/Modal";

// Generic CRUD table for the admin. The columns come from lib/admin-tables.js.

function display(col, value, refs) {
  if (value === null || value === undefined || value === "") return <span className="text-faint">null</span>;
  if (col.type === "bool") return value ? "true" : "false";
  if (col.type === "fk") {
    const opt = refs[col.ref]?.find((o) => o.value === value);
    return opt ? <span title={`id ${value}`}>{opt.label}</span> : value;
  }
  const s = String(value);
  return s.length > 60 ? `${s.slice(0, 60)}…` : s;
}

function Field({ col, value, refs, isNew }) {
  const readOnly = col.ro || (!isNew && col.createOnly);
  const common = { name: col.name, defaultValue: value ?? "", disabled: readOnly, required: col.required && !readOnly, className: "input" };
  let input;
  switch (col.type) {
    case "bool":
      input = <input type="checkbox" name={col.name} defaultChecked={isNew ? true : Boolean(value)} disabled={readOnly} className="h-5 w-5" />;
      break;
    case "textarea":
      input = <textarea rows={3} {...common} />;
      break;
    case "int":
    case "num":
      input = <input type="number" step={col.type === "int" ? 1 : "any"} {...common} />;
      break;
    case "date":
      input = <input type="date" {...common} />;
      break;
    case "datetime":
      input = <input type="datetime-local" {...common} />;
      break;
    case "password":
      input = <input type="password" name="password" minLength={8} required={isNew} placeholder={isNew ? "" : "leave empty to keep"} className="input" />;
      break;
    case "select":
      input = (
        <select {...common}>
          {!col.required && <option value="">null</option>}
          {col.options.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
      );
      break;
    case "fk":
      input = (
        <select {...common}>
          <option value="">{col.required ? "Choose…" : "null"}</option>
          {(refs[col.ref] ?? []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      );
      break;
    default:
      input = <input type="text" {...common} />;
  }
  return (
    <label className="block">
      <span className="label">{col.name}{col.required && !readOnly ? " *" : ""}</span>
      {input}
    </label>
  );
}

function RowForm({ table, config, refs, row, onClose }) {
  const isNew = !row;
  const { run, busy, error } = useAction();
  const title = isNew ? `New row in ${table}` : `Edit ${table} #${row.__key}`;

  async function onSubmit(e) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const body = {};
    for (const c of config.columns) {
      if (c.ro) continue;
      body[c.name] = c.type === "bool" ? fd.has(c.name) : fd.get(c.name) ?? undefined;
    }
    const url = isNew ? `/api/admin/data/${table}` : `/api/admin/data/${table}/${encodeURIComponent(row.__key)}`;
    const res = await run(() => api(url, { method: isNew ? "POST" : "PUT", body }));
    if (res) onClose();
  }

  return (
    <Modal label={title} onClose={onClose}
      className="mx-auto my-8 max-h-[calc(100dvh-4rem)] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-3xl">
      <form onSubmit={onSubmit} className="card grid gap-3">
        <h2 className="text-lg font-semibold">{title}</h2>
        {config.columns.filter((c) => !(isNew && c.ro)).map((c) => (
          <Field key={c.name} col={c} value={row?.[c.name]} refs={refs} isNew={isNew} />
        ))}
        <ErrorText error={error} />
        <div className="flex gap-2">
          <button className="btn-primary" disabled={busy}>{busy ? "Saving…" : "Save"}</button>
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}

export default function DataTable({ table, config, rows, refs }) {
  const [editing, setEditing] = useState(null); // null = closed, "new" or a row
  const { run, error } = useAction();
  const visible = config.columns.filter((c) => c.type !== "password");

  return (
    <div className="grid gap-3">
      {!config.noCreate && (
        <div><button className="btn-primary btn-sm" onClick={() => setEditing("new")}>+ New row</button></div>
      )}
      <ErrorText error={error} />
      <div className="card overflow-x-auto p-0">
        <table className="table">
          <thead>
            <tr>
              {visible.map((c) => <th key={c.name}>{c.name}</th>)}
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.__key} className="hover:bg-surface-sunk/60">
                {visible.map((c) => <td key={c.name} className="whitespace-nowrap">{display(c, r[c.name], refs)}</td>)}
                <td className="whitespace-nowrap">
                  <button className="btn-secondary btn-sm mr-1" onClick={() => setEditing(r)}>Edit</button>
                  {!config.noDelete && (
                    <button className="btn-danger btn-sm" onClick={() => {
                      if (window.confirm(`Delete ${table} #${r.__key}?`)) {
                        run(() => api(`/api/admin/data/${table}/${encodeURIComponent(r.__key)}`, { method: "DELETE" }));
                      }
                    }}>Delete</button>
                  )}
                </td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={visible.length + 1} className="py-6 text-center text-muted">No rows.</td></tr>}
          </tbody>
        </table>
      </div>
      {editing && (
        <RowForm table={table} config={config} refs={refs} row={editing === "new" ? null : editing} onClose={() => setEditing(null)} />
      )}
    </div>
  );
}
