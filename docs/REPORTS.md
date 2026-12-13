# Stage 5 - Reports

All reports are generated from the database by [`web/lib/reports.js`](../web/lib/reports.js) and
downloaded from `GET /api/reports/<name>?format=pdf|xlsx|csv`.

| Report | Who | Where in the app | Data |
|---|---|---|---|
| `platform-revenue` | admin | Admin -> Reports | Per month: payments, gross, platform fees, trainer payouts, tools-only revenue (view `v_monthly_revenue`) |
| `trainer-leaderboard` | admin | Admin -> Reports | Per trainer: city, rating, reviews, active clients, gross and platform fees in the last 90 days |
| `food-usage` | admin | Admin -> Reports | Top 100 foods: times logged, number of clients, verified, added by |
| `trainer-earnings` | trainer (own), admin (any, `trainer_id=`) | Trainer -> Earnings, Admin -> Reports | Per month: payments, gross, platform fee, net |
| `client-progress` | client (own), his trainer, admin (`client_id=`) | Client -> Progress, Trainer -> client page, Admin -> Reports | Per week (last 12): average weight, weigh-ins, average kcal vs goal, days logged, workouts done / planned, sets logged |

## Formats

- **CSV** - written by hand, with a UTF-8 BOM so Excel shows the characters correctly.
- **Excel (.xlsx)** - `exceljs`: title, subtitle, green header row, number formats for money.
- **PDF** - `pdf-lib`: title, date, table with column widths computed from the content,
  alternating row colours, automatic new pages with the header repeated, page numbers.

## SQL used

The client progress report builds one row per week with `generate_series` and computes each
metric with a correlated subquery, for example:

```sql
WITH weeks AS (
  SELECT generate_series(date_trunc('week', $2::date) - interval '11 weeks',
                         date_trunc('week', $2::date), interval '1 week')::date AS week
)
SELECT w.week,
       (SELECT round(avg(weight_kg), 1) FROM body_weight_logs
         WHERE client_id = $1 AND log_date >= w.week AND log_date < w.week + 7) AS avg_weight,
       (SELECT round(avg(kcal)) FROM v_daily_nutrition
         WHERE client_id = $1 AND log_date >= w.week AND log_date < w.week + 7) AS avg_kcal,
       ...
FROM weeks w ORDER BY w.week;
```
