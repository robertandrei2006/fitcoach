import { query, queryOne, transaction } from "./db";
import { HttpError } from "./http";
import { hashPassword } from "./auth";
import { TABLES, REFS } from "./admin-tables";

// ---------------------------------------------------------------------
// Generic CRUD engine used by the admin pages and /api/admin/data/*.
// It builds SQL from the configuration in admin-tables.js.
// ---------------------------------------------------------------------

export const PAGE_SIZE = 25;

export function getTable(name) {
  const t = TABLES[name];
  if (!t) throw new HttpError(404, "Unknown table.");
  return t;
}

// SELECT list: datetime columns are formatted as text for the browser
function selectList(t) {
  return t.columns
    .filter((c) => !c.virtual)
    .map((c) => (c.type === "datetime" ? `to_char(${c.name}, 'YYYY-MM-DD"T"HH24:MI') AS ${c.name}` : c.name))
    .join(", ");
}

// "12~3" -> WHERE trainer_id = $1 AND specialty_id = $2 (composite keys)
function keyWhere(t, key, offset = 0) {
  const parts = String(key).split("~");
  if (parts.length !== t.pk.length) throw new HttpError(404, "Not found.");
  return {
    sql: t.pk.map((col, i) => `${col} = $${offset + i + 1}`).join(" AND "),
    values: parts,
  };
}

export const rowKey = (t, row) => t.pk.map((c) => row[c]).join("~");

export async function listRows(name, { page = 1, q = "" } = {}) {
  const t = getTable(name);
  const params = [];
  let where = "";
  if (q && t.search?.length) {
    params.push(`%${q}%`);
    where = `WHERE ${t.search.map((c) => `${c}::text ILIKE $1`).join(" OR ")}`;
  }
  const order = t.pk.map((c) => `${c} DESC`).join(", ");
  const offset = (Math.max(1, page) - 1) * PAGE_SIZE;
  const rows = await query(
    `SELECT ${selectList(t)} FROM ${name} ${where} ORDER BY ${order} LIMIT ${PAGE_SIZE} OFFSET ${offset}`,
    params
  );
  const { n } = await queryOne(`SELECT count(*)::int AS n FROM ${name} ${where}`, params);
  return { rows, total: n };
}

// Option lists for the fk columns of a table: { refName: [{value, label}] }
export async function loadRefs(name) {
  const t = getTable(name);
  const refs = [...new Set(t.columns.filter((c) => c.ref).map((c) => c.ref))];
  const entries = await Promise.all(refs.map(async (r) => [r, await query(REFS[r])]));
  return Object.fromEntries(entries);
}

// Converts a form value to the right JS type ('' -> NULL)
async function coerce(col, raw) {
  if (col.type === "bool") return raw === true || raw === "true" || raw === "on";
  if (raw === undefined || raw === null || raw === "") {
    if (col.required) throw new HttpError(400, `${col.name} is required.`);
    return null;
  }
  switch (col.type) {
    case "int":
    case "fk":
    case "num": {
      const n = Number(raw);
      if (!Number.isFinite(n)) throw new HttpError(400, `${col.name} must be a number.`);
      return n;
    }
    case "select":
      if (!col.options.includes(raw)) throw new HttpError(400, `${col.name}: invalid option.`);
      return raw;
    case "password":
      if (String(raw).length < 8) throw new HttpError(400, "The password must have at least 8 characters.");
      return hashPassword(String(raw));
    default:
      return String(raw);
  }
}

function writableColumns(t, mode) {
  return t.columns.filter((c) => !c.ro && !(mode === "update" && c.createOnly));
}

export async function createRow(name, body) {
  const t = getTable(name);
  if (t.noCreate) throw new HttpError(405, "Rows cannot be created in this table.");
  const cols = [];
  const values = [];
  for (const c of writableColumns(t, "create")) {
    if (c.type === "password") {
      if (!body.password) throw new HttpError(400, "A password is required for a new user.");
      cols.push("password_hash");
    } else {
      const isEmpty = body[c.name] === undefined || body[c.name] === "";
      if (isEmpty && c.type !== "bool" && !c.required) continue; // let the column DEFAULT apply
      cols.push(c.name);
    }
    values.push(await coerce({ ...c, required: c.required || c.type === "password" }, body[c.name]));
  }
  const placeholders = values.map((_, i) => `$${i + 1}`).join(", ");

  return transaction(async (db) => {
    const { rows } = await db.query(
      `INSERT INTO ${name} (${cols.join(", ")}) VALUES (${placeholders}) RETURNING ${t.pk.join(", ")}`,
      values
    );
    if (name === "users") await createEmptyProfile(db, rows[0].id);
    return rows[0];
  });
}

// A new client / trainer created by the admin gets a minimal profile, so all pages work.
async function createEmptyProfile(db, userId) {
  const { rows } = await db.query("SELECT r.name FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = $1", [userId]);
  if (rows[0].name === "client") {
    await db.query("INSERT INTO client_profiles (user_id) VALUES ($1)", [userId]);
  } else if (rows[0].name === "trainer") {
    await db.query(
      `INSERT INTO trainer_profiles (user_id, headline, city_id, price_monthly)
       VALUES ($1, 'New trainer', (SELECT min(id) FROM cities), 100)`,
      [userId]
    );
  }
}

export async function updateRow(name, key, body) {
  const t = getTable(name);
  const sets = [];
  const values = [];
  for (const c of writableColumns(t, "update")) {
    if (c.type === "password") {
      if (!body.password) continue; // empty password field = keep the old one
      values.push(await coerce(c, body.password));
      sets.push(`password_hash = $${values.length}`);
    } else {
      values.push(await coerce(c, body[c.name]));
      sets.push(`${c.name} = $${values.length}`);
    }
  }
  if (sets.length === 0) throw new HttpError(400, "Nothing to update.");
  const where = keyWhere(t, key, values.length);
  const row = await queryOne(
    `UPDATE ${name} SET ${sets.join(", ")} WHERE ${where.sql} RETURNING ${t.pk.join(", ")}`,
    [...values, ...where.values]
  );
  if (!row) throw new HttpError(404, "Row not found.");
  return row;
}

export async function deleteRow(name, key) {
  const t = getTable(name);
  if (t.noDelete) throw new HttpError(405, "Rows cannot be deleted from this table.");
  const where = keyWhere(t, key);
  const row = await queryOne(`DELETE FROM ${name} WHERE ${where.sql} RETURNING ${t.pk.join(", ")}`, where.values);
  if (!row) throw new HttpError(404, "Row not found.");
  return row;
}
