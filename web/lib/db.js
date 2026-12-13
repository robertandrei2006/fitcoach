import pg from "pg";

// NUMERIC columns come back from pg as strings by default (to avoid losing
// precision). Our numbers are small (kg, kcal, RON), so we parse them.
pg.types.setTypeParser(pg.types.builtins.NUMERIC, (v) => (v === null ? null : parseFloat(v)));
pg.types.setTypeParser(pg.types.builtins.INT8, (v) => (v === null ? null : parseInt(v, 10)));
// DATE columns are returned as 'YYYY-MM-DD' strings (no timezone surprises).
pg.types.setTypeParser(pg.types.builtins.DATE, (v) => v);

// One connection pool for the whole app, reused between hot reloads in `npm run dev`.
const globalForPg = globalThis;

export const pool =
  globalForPg.pgPool ??
  new pg.Pool({
    connectionString: process.env.DATABASE_URL,
    max: 10,
    idleTimeoutMillis: 30_000,
  });

if (process.env.NODE_ENV !== "production") globalForPg.pgPool = pool;

// Every connection works in Romanian time, the same zone the UI uses (TIME_ZONE in lib/format.js):
// CURRENT_DATE, now()::date, created_at::date and date_trunc('month', paid_at) then give the same days
// and months the user sees. The SET runs once per connection, the first time it is taken from the pool,
// and is awaited, so no query ever runs in the server's zone. If it fails, the error is logged and the
// connection is destroyed (release(err)), so the pool opens a new one; one new try is made.
const TIME_ZONE_SQL = "SET TIME ZONE 'Europe/Bucharest'";
async function connect(retry = true) {
  const client = await pool.connect();
  if (client.fcTimeZoneSet) return client;
  try {
    await client.query(TIME_ZONE_SQL);
    client.fcTimeZoneSet = true;
    return client;
  } catch (err) {
    console.error("[db] SET TIME ZONE failed, closing the connection:", err.message);
    client.release(err);
    if (retry) return connect(false);
    throw err;
  }
}

// query("SELECT ... WHERE id = $1", [id]) -> rows
// Values are always sent as parameters ($1, $2 ...), never concatenated: no SQL injection.
export async function query(text, params = []) {
  const client = await connect();
  try {
    const result = await client.query(text, params);
    client.release();
    return result.rows;
  } catch (err) {
    client.release(err); // like pool.query: a connection that failed is not reused
    throw err;
  }
}

// First row or null
export async function queryOne(text, params = []) {
  const rows = await query(text, params);
  return rows[0] ?? null;
}

// Runs fn(client) inside BEGIN ... COMMIT; any error -> ROLLBACK.
export async function transaction(fn) {
  const client = await connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}
