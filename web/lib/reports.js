import ExcelJS from "exceljs";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { query, queryOne } from "./db";
import { HttpError } from "./http";
import { canAccessClient } from "./access";
import { today } from "./validate";
import { TIME_ZONE } from "./format";

// ---------------------------------------------------------------------
// Reports (Stage 5). Every report is generated from SQL and exported as
// CSV, Excel (.xlsx) or PDF.
//   roles:   who may generate it
//   load():  returns { subtitle, rows } and checks data-level access
// ---------------------------------------------------------------------

export const REPORTS = {
  "platform-revenue": {
    title: "Platform revenue by month",
    roles: ["admin"],
    columns: [
      { key: "month", label: "Month" },
      { key: "payments", label: "Payments", type: "int" },
      { key: "gross", label: "Gross (RON)", type: "money" },
      { key: "platform_fees", label: "Platform fees (RON)", type: "money" },
      { key: "trainer_payouts", label: "Trainer payouts (RON)", type: "money" },
      { key: "tools_only", label: "Tools-only revenue (RON)", type: "money" },
    ],
    async load() {
      const rows = await query(
        `SELECT to_char(month, 'YYYY-MM') AS month,
                sum(payments)::int AS payments, sum(gross) AS gross,
                sum(platform_fees) AS platform_fees, sum(trainer_payouts) AS trainer_payouts,
                COALESCE(sum(gross) FILTER (WHERE subscription_type = 'TOOLS_ONLY'), 0) AS tools_only
         FROM v_monthly_revenue
         GROUP BY month ORDER BY month`
      );
      return { subtitle: "All payments, split between the platform and the trainers", rows };
    },
  },

  "trainer-leaderboard": {
    title: "Trainer leaderboard",
    roles: ["admin"],
    columns: [
      { key: "trainer", label: "Trainer" },
      { key: "city", label: "City" },
      { key: "rating", label: "Rating", type: "num" },
      { key: "reviews", label: "Reviews", type: "int" },
      { key: "active_clients", label: "Active clients", type: "int" },
      { key: "gross_90d", label: "Gross 90 days (RON)", type: "money" },
      { key: "fees_90d", label: "Platform fees 90 days (RON)", type: "money" },
    ],
    async load() {
      const rows = await query(
        `SELECT u.full_name AS trainer, c.name AS city, tp.rating_avg AS rating, tp.rating_count AS reviews,
                (SELECT count(*) FROM subscriptions s WHERE s.trainer_id = tp.user_id AND s.status = 'active')::int AS active_clients,
                COALESCE(sum(p.amount), 0) AS gross_90d,
                COALESCE(sum(p.platform_fee_amount), 0) AS fees_90d
         FROM trainer_profiles tp
         JOIN users u  ON u.id = tp.user_id
         JOIN cities c ON c.id = tp.city_id
         LEFT JOIN subscriptions s ON s.trainer_id = tp.user_id
         LEFT JOIN payments p ON p.subscription_id = s.id AND p.paid_at >= $1::date - 90
         GROUP BY tp.user_id, u.full_name, c.name
         ORDER BY gross_90d DESC, rating DESC`,
        [today()]
      );
      return { subtitle: "Revenue in the last 90 days", rows };
    },
  },

  "trainer-earnings": {
    title: "Trainer earnings by month",
    roles: ["trainer", "admin"],
    columns: [
      { key: "month", label: "Month" },
      { key: "payments", label: "Payments", type: "int" },
      { key: "gross", label: "Gross (RON)", type: "money" },
      { key: "fees", label: "Platform fee (RON)", type: "money" },
      { key: "net", label: "Net (RON)", type: "money" },
    ],
    async load(user, params) {
      const trainerId = user.role === "trainer" ? user.id : Number(params.get("trainer_id"));
      const t = await queryOne("SELECT full_name FROM users u JOIN trainer_profiles tp ON tp.user_id = u.id WHERE u.id = $1", [trainerId]);
      if (!t) throw new HttpError(404, "Trainer not found.");
      const rows = await query(
        `SELECT to_char(date_trunc('month', p.paid_at), 'YYYY-MM') AS month, count(*)::int AS payments,
                sum(p.amount) AS gross, sum(p.platform_fee_amount) AS fees, sum(p.trainer_amount) AS net
         FROM payments p JOIN subscriptions s ON s.id = p.subscription_id
         WHERE s.trainer_id = $1
         GROUP BY 1 ORDER BY 1`,
        [trainerId]
      );
      return { subtitle: t.full_name, rows };
    },
  },

  "client-progress": {
    title: "Client progress (last 12 weeks)",
    roles: ["client", "trainer", "admin"],
    columns: [
      { key: "week", label: "Week of" },
      { key: "avg_weight", label: "Avg weight (kg)", type: "num" },
      { key: "weigh_ins", label: "Weigh-ins", type: "int" },
      { key: "avg_kcal", label: "Avg kcal/day", type: "int" },
      { key: "goal_kcal", label: "Goal kcal", type: "int" },
      { key: "days_logged", label: "Days logged", type: "int" },
      { key: "workouts_done", label: "Workouts done", type: "int" },
      { key: "workouts_planned", label: "Workouts planned", type: "int" },
      { key: "sets_logged", label: "Sets logged", type: "int" },
    ],
    async load(user, params) {
      const clientId = user.role === "client" ? user.id : Number(params.get("client_id"));
      if (!Number.isInteger(clientId) || !(await canAccessClient(user, clientId))) throw new HttpError(404, "Client not found.");
      const c = await queryOne("SELECT full_name FROM users WHERE id = $1", [clientId]);
      // One row per week; each metric comes from its own correlated subquery
      const rows = await query(
        `WITH weeks AS (
           SELECT generate_series(date_trunc('week', $2::date) - interval '11 weeks',
                                  date_trunc('week', $2::date), interval '1 week')::date AS week
         )
         SELECT to_char(w.week, 'YYYY-MM-DD') AS week,
                (SELECT round(avg(weight_kg), 1) FROM body_weight_logs
                  WHERE client_id = $1 AND log_date >= w.week AND log_date < w.week + 7) AS avg_weight,
                (SELECT count(*)::int FROM body_weight_logs
                  WHERE client_id = $1 AND log_date >= w.week AND log_date < w.week + 7) AS weigh_ins,
                (SELECT round(avg(kcal))::int FROM v_daily_nutrition
                  WHERE client_id = $1 AND log_date >= w.week AND log_date < w.week + 7) AS avg_kcal,
                (SELECT kcal FROM nutrition_goals
                  WHERE client_id = $1 AND valid_from < w.week + 7 ORDER BY valid_from DESC LIMIT 1) AS goal_kcal,
                (SELECT count(DISTINCT log_date)::int FROM food_logs
                  WHERE client_id = $1 AND log_date >= w.week AND log_date < w.week + 7) AS days_logged,
                (SELECT count(*)::int FROM workouts
                  WHERE client_id = $1 AND status = 'done' AND scheduled_date >= w.week AND scheduled_date < w.week + 7) AS workouts_done,
                (SELECT count(*)::int FROM workouts
                  WHERE client_id = $1 AND scheduled_date >= w.week AND scheduled_date < w.week + 7) AS workouts_planned,
                (SELECT count(*)::int FROM set_logs sl
                  JOIN workout_exercises we ON we.id = sl.workout_exercise_id
                  JOIN workouts wo ON wo.id = we.workout_id
                  WHERE wo.client_id = $1 AND wo.scheduled_date >= w.week AND wo.scheduled_date < w.week + 7) AS sets_logged
         FROM weeks w ORDER BY w.week`,
        [clientId, today()]
      );
      return { subtitle: c.full_name, rows };
    },
  },

  "food-usage": {
    title: "Food usage",
    roles: ["admin"],
    columns: [
      { key: "food", label: "Food" },
      { key: "brand", label: "Brand" },
      { key: "verified", label: "Verified" },
      { key: "added_by", label: "Added by" },
      { key: "times_logged", label: "Times logged", type: "int" },
      { key: "clients", label: "Clients", type: "int" },
    ],
    async load() {
      const rows = await query(
        `SELECT f.name AS food, f.brand, CASE WHEN f.is_verified THEN 'yes' ELSE 'no' END AS verified,
                COALESCE(u.full_name, 'fixtures') AS added_by,
                count(fl.id)::int AS times_logged, count(DISTINCT fl.client_id)::int AS clients
         FROM foods f
         LEFT JOIN users u ON u.id = f.created_by
         LEFT JOIN food_logs fl ON fl.food_id = f.id
         WHERE f.is_active
         GROUP BY f.id, u.full_name
         ORDER BY times_logged DESC, f.name
         LIMIT 100`
      );
      return { subtitle: "Most logged foods (top 100)", rows };
    },
  },
};

// ---------- Exporters ----------

const fmt = (v, type) => {
  if (v === null || v === undefined) return "";
  if (type === "money") return Number(v).toFixed(2);
  if (type === "num") return String(Math.round(Number(v) * 100) / 100);
  return String(v);
};

export function toCsv(report, rows) {
  const esc = (s) => (/[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  const lines = [
    report.columns.map((c) => esc(c.label)).join(","),
    ...rows.map((r) => report.columns.map((c) => esc(fmt(r[c.key], c.type))).join(",")),
  ];
  return "﻿" + lines.join("\r\n"); // BOM so Excel opens UTF-8 correctly
}

export async function toXlsx(report, rows, subtitle) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "FitCoach";
  const ws = wb.addWorksheet(report.title.slice(0, 31));
  ws.addRow([report.title]).font = { bold: true, size: 14 };
  ws.addRow([`${subtitle} - generated ${new Date().toLocaleString("en-GB", { timeZone: TIME_ZONE })}`]).font = { italic: true, color: { argb: "FF64748B" } };
  ws.addRow([]);
  const header = ws.addRow(report.columns.map((c) => c.label));
  header.font = { bold: true, color: { argb: "FFFFFFFF" } };
  header.eachCell((cell) => {
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF059669" } };
  });
  for (const r of rows) {
    ws.addRow(report.columns.map((c) => (c.type && r[c.key] !== null && r[c.key] !== undefined ? Number(r[c.key]) : r[c.key] ?? "")));
  }
  report.columns.forEach((c, i) => {
    const col = ws.getColumn(i + 1);
    col.width = Math.max(12, c.label.length + 2);
    if (c.type === "money") col.numFmt = "#,##0.00";
  });
  return Buffer.from(await wb.xlsx.writeBuffer());
}

// The standard PDF fonts only know Latin-1 characters: remove diacritics etc.
const pdfText = (s) => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\x20-\x7E\xA0-\xFF]/g, "?");

export async function toPdf(report, rows, subtitle) {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const landscape = report.columns.length > 6;
  const [W, H] = landscape ? [842, 595] : [595, 842];
  const M = 40, rowH = 18, size = 9;

  // Column widths proportional to the longest text in each column
  const texts = rows.map((r) => report.columns.map((c) => pdfText(fmt(r[c.key], c.type))));
  const natural = report.columns.map((c, i) =>
    Math.max(bold.widthOfTextAtSize(pdfText(c.label), size), ...texts.map((t) => font.widthOfTextAtSize(t[i], size))) + 10
  );
  const scale = Math.min(1, (W - 2 * M) / natural.reduce((a, b) => a + b, 0));
  const widths = natural.map((w) => w * scale);

  let page, y, pageNo = 0;
  const newPage = () => {
    page = pdf.addPage([W, H]);
    pageNo += 1;
    y = H - M;
    if (pageNo === 1) {
      page.drawText(pdfText(report.title), { x: M, y: y - 16, size: 18, font: bold, color: rgb(0.02, 0.37, 0.27) });
      page.drawText(pdfText(`${subtitle} - generated ${new Date().toLocaleString("en-GB", { timeZone: TIME_ZONE })}`), { x: M, y: y - 34, size: 10, font, color: rgb(0.4, 0.45, 0.5) });
      y -= 56;
    }
    // table header
    page.drawRectangle({ x: M, y: y - rowH + 4, width: W - 2 * M, height: rowH, color: rgb(0.02, 0.59, 0.41) });
    let x = M;
    report.columns.forEach((c, i) => {
      page.drawText(pdfText(c.label), { x: x + 4, y: y - 9, size, font: bold, color: rgb(1, 1, 1), maxWidth: widths[i] - 6 });
      x += widths[i];
    });
    y -= rowH;
    page.drawText(`FitCoach - page ${pageNo}`, { x: W - M - 80, y: 20, size: 8, font, color: rgb(0.5, 0.5, 0.5) });
  };

  newPage();
  texts.forEach((t, r) => {
    if (y < M + rowH) newPage();
    if (r % 2 === 1) page.drawRectangle({ x: M, y: y - rowH + 4, width: W - 2 * M, height: rowH, color: rgb(0.95, 0.97, 0.96) });
    let x = M;
    t.forEach((cell, i) => {
      page.drawText(cell, { x: x + 4, y: y - 9, size, font, color: rgb(0.1, 0.1, 0.1), maxWidth: widths[i] - 6 });
      x += widths[i];
    });
    y -= rowH;
  });
  if (rows.length === 0) page.drawText("No data.", { x: M, y: y - 12, size: 10, font });

  return Buffer.from(await pdf.save());
}
