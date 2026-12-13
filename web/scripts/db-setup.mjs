// Runs automatically before `npm run dev` and `npm start` (see "predev" in package.json).
//
//  - Empty database (or an old schema)  -> creates the tables and loads the fixtures:
//      db/schema.sql  +  db/seed.sql  +  db/indexes.sql
//  - Database already set up            -> only applies db/migrations/*.sql and
//                                          db/indexes.sql (both idempotent)
//  - `npm run db:reset`                 -> drops everything and starts again
import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("\n[db] DATABASE_URL is missing. Create web/.env.local (see web/.env.example).\n");
  process.exit(1);
}

const dbDir = path.resolve(process.cwd(), "../db");
const read = (file) => fs.readFileSync(path.join(dbDir, file), "utf8");
const reset = process.argv.includes("--reset");

const client = new pg.Client({ connectionString: url });
await client.connect();
// Same time zone as the app (lib/db.js): fixture dates relative to CURRENT_DATE match the app's "today"
await client.query("SET TIME ZONE 'Europe/Bucharest'");

try {
  // "user_reports" is the newest table (version 2). If it is missing, the database is
  // empty or has an older schema -> it is rebuilt with the fixtures.
  const { rows } = await client.query("SELECT to_regclass('public.user_reports') AS t");
  const isSetUp = Boolean(rows[0].t);

  if (reset || !isSetUp) {
    console.log(`[db] ${reset ? "Reset requested" : "Empty database (or an old schema)"}: creating tables and loading fixtures...`);
    const started = Date.now();
    await client.query(read("schema.sql"));
    await client.query(read("seed.sql"));
    await client.query(read("indexes.sql"));
    console.log(`[db] Done in ${((Date.now() - started) / 1000).toFixed(1)} s.`);
  } else {
    const migrationsDir = path.join(dbDir, "migrations");
    const files = fs.existsSync(migrationsDir) ? fs.readdirSync(migrationsDir).filter((f) => f.endsWith(".sql")).sort() : [];
    for (const f of files) await client.query(read(path.join("migrations", f)));
    await client.query(read("indexes.sql"));
    console.log("[db] Database already set up (fixtures skipped). Use `npm run db:reset` to start over.");
  }
} catch (err) {
  console.error("[db] Setup failed:", err.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
