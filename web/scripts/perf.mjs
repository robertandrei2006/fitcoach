// Stage 4 - performance measurements.
//   npm run perf:bulk     -> loads db/perf/bulk_data.sql (~900k diary rows)
//   npm run perf:explain  -> EXPLAIN ANALYZE of the key queries WITHOUT and WITH
//                            each index; writes docs/PERFORMANCE_RESULTS.md
//   npm run perf:cleanup  -> removes the bulk data
//
// "Without" is measured inside a transaction: BEGIN; DROP INDEX ...; EXPLAIN
// ANALYZE ...; ROLLBACK - so the index is never really lost.
import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const cmd = process.argv[2];
const root = path.resolve(process.cwd(), "..");
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
// Same time zone as the app (lib/db.js) and the fixtures (db-setup.mjs): the bulk rows and the measured
// queries use the same CURRENT_DATE as the app, also just after midnight
await client.query("SET TIME ZONE 'Europe/Bucharest'");

async function runFile(rel) {
  const started = Date.now();
  await client.query(fs.readFileSync(path.join(root, rel), "utf8"));
  console.log(`[perf] ${rel} done in ${((Date.now() - started) / 1000).toFixed(1)} s`);
}

// Values used by the queries (taken from the bulk data)
async function sampleValues() {
  const one = async (sql) => (await client.query(sql)).rows[0];
  const c = await one("SELECT u.id FROM users u WHERE u.email = 'bulk.client777@perf.test'");
  const t = await one("SELECT u.id FROM users u WHERE u.email = 'bulk.trainer321@perf.test'");
  const f = await one("SELECT id FROM foods WHERE name = 'Chicken variant 12340'");
  if (!c || !t || !f) throw new Error("Bulk data not found: run `npm run perf:bulk` first.");
  const d = await one("SELECT (CURRENT_DATE - 10)::text AS d");
  const cv = await one(`SELECT cv.id, max(m.id) - 3 AS last FROM conversations cv JOIN messages m ON m.conversation_id = cv.id
                        WHERE cv.client_id = ${c.id} GROUP BY cv.id ORDER BY cv.id LIMIT 1`);
  return { clientId: c.id, trainerId: t.id, foodId: f.id, day: d.d, conversationId: cv.id, lastMessageId: cv.last };
}

const QUERIES = (v) => [
  {
    id: "Q1", title: "Food diary of one client for one day", indexes: ["food_logs_client_date_idx"],
    sql: `SELECT id, meal_type, grams, name, round(kcal) AS kcal
          FROM v_food_log_nutrients
          WHERE client_id = $1 AND log_date = $2`,
    params: [v.clientId, v.day],
  },
  {
    id: "Q2", title: "Food search: name contains a text", indexes: ["foods_name_trgm_idx"],
    sql: `SELECT id, name, kcal_100g FROM foods
          WHERE is_active AND lower(name) LIKE '%' || $1 || '%'
          ORDER BY (lower(name) LIKE $1 || '%') DESC, is_verified DESC, length(name), name LIMIT 20`,
    params: ["chicken variant 1234"],
  },
  {
    id: "Q3", title: "Is a food used in any diary? (check before deleting a food)", indexes: ["food_logs_food_idx"],
    sql: "SELECT count(*) FROM food_logs WHERE food_id = $1",
    params: [v.foodId],
  },
  {
    id: "Q4", title: "Reviews on a trainer profile, newest first", indexes: ["reviews_trainer_created_idx"],
    sql: `SELECT r.id, r.rating, r.comment, r.created_at FROM reviews r
          WHERE r.trainer_id = $1 ORDER BY r.created_at DESC`,
    params: [v.trainerId],
  },
  {
    id: "Q5", title: "Platform revenue of the last 30 days", indexes: ["payments_paid_at_idx"],
    sql: "SELECT count(*), sum(amount), sum(platform_fee_amount) FROM payments WHERE paid_at >= CURRENT_DATE - 30",
    params: [],
  },
  {
    id: "Q6", title: "Best rated trainers accepting clients (top 20)", indexes: ["trainer_profiles_rating_idx"],
    sql: `SELECT user_id, rating_avg, rating_count FROM trainer_profiles
          WHERE accepting_clients ORDER BY rating_avg DESC, rating_count DESC LIMIT 20`,
    params: [],
  },
  {
    id: "Q7", title: "New chat messages of a conversation (polling every 4 s)", indexes: ["messages_conversation_id_idx"],
    sql: "SELECT id, sender_id, body, created_at FROM messages WHERE conversation_id = $1 AND id > $2 ORDER BY id",
    params: [v.conversationId, v.lastMessageId],
  },
];

// Runs EXPLAIN ANALYZE 5 times and keeps the median execution time + the plan
async function explain(q) {
  const times = [];
  let plan = "";
  for (let i = 0; i < 5; i++) {
    const { rows } = await client.query(`EXPLAIN (ANALYZE, BUFFERS) ${q.sql}`, q.params);
    plan = rows.map((r) => r["QUERY PLAN"]).join("\n");
    times.push(Number(/Execution Time: ([\d.]+) ms/.exec(plan)[1]));
  }
  times.sort((a, b) => a - b);
  return { ms: times[2], plan };
}

async function measure() {
  const v = await sampleValues();
  const counts = (await client.query(
    `SELECT (SELECT count(*) FROM food_logs) AS food_logs, (SELECT count(*) FROM foods) AS foods,
            (SELECT count(*) FROM reviews) AS reviews, (SELECT count(*) FROM payments) AS payments,
            (SELECT count(*) FROM messages) AS messages,
            (SELECT count(*) FROM trainer_profiles) AS trainers`)).rows[0];
  // fresh statistics (and flushes the GIN index pending list) before measuring
  await client.query("VACUUM ANALYZE");

  const results = [];
  for (const q of QUERIES(v)) {
    await client.query("BEGIN");
    for (const ix of q.indexes) await client.query(`DROP INDEX IF EXISTS ${ix}`);
    const before = await explain(q);
    await client.query("ROLLBACK"); // the index is back
    const after = await explain(q);
    results.push({ ...q, before, after });
    console.log(`${q.id}  ${before.ms.toFixed(3).padStart(10)} ms -> ${after.ms.toFixed(3).padStart(8)} ms   ${q.title}`);
  }

  const node = (plan) => plan.split("\n").find((l) => /Scan|Seq|Bitmap/.test(l))?.trim().replace(/^->\s+/, "").replace(/\s+\(cost.*$/, "") ?? "";
  let md = `# Performance results (generated by \`npm run perf:explain\`)\n\n`;
  md += `Generated: ${new Date().toISOString()}\n\n`;
  md += `Rows: ${Object.entries(counts).map(([k, n]) => `${k} = ${Number(n).toLocaleString("en-US")}`).join(", ")}\n\n`;
  md += `Median of 5 runs of \`EXPLAIN (ANALYZE, BUFFERS)\`.\n\n`;
  md += "| Query | Index | Without index | With index | Speed-up | Plan without -> with |\n|---|---|---:|---:|---:|---|\n";
  for (const r of results) {
    md += `| ${r.id} ${r.title} | \`${r.indexes.join(", ")}\` | ${r.before.ms.toFixed(3)} ms | ${r.after.ms.toFixed(3)} ms | ${(r.before.ms / r.after.ms).toFixed(0)}x | ${node(r.before.plan)} -> ${node(r.after.plan)} |\n`;
  }
  for (const r of results) {
    md += `\n## ${r.id}. ${r.title}\n\n\`\`\`sql\n${r.sql.replace(/\n\s+/g, "\n")}\n\`\`\`\n\n`;
    md += `### Without \`${r.indexes.join(", ")}\`\n\n\`\`\`\n${r.before.plan}\n\`\`\`\n\n### With the index\n\n\`\`\`\n${r.after.plan}\n\`\`\`\n`;
  }
  fs.writeFileSync(path.join(root, "docs/PERFORMANCE_RESULTS.md"), md);
  console.log("[perf] Written docs/PERFORMANCE_RESULTS.md");
}

try {
  if (cmd === "bulk") await runFile("db/perf/bulk_data.sql");
  else if (cmd === "cleanup") {
    await runFile("db/perf/cleanup.sql");
    await client.query("VACUUM ANALYZE");
  } else if (cmd === "explain") await measure();
  else console.log("Usage: node scripts/perf.mjs bulk|explain|cleanup");
} catch (err) {
  console.error("[perf] Failed:", err.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
