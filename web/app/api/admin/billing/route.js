import { transaction } from "@/lib/db";
import { route, json } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { today } from "@/lib/validate";

// Simulates the monthly billing run: every active subscription whose period
// has ended is charged for the next month (one payment per missed month).
export const POST = route(async () => {
  await requireUser(["admin"]);
  const day = today();

  const charged = await transaction(async (db) => {
    let total = 0;
    for (let i = 0; i < 24; i++) {
      // Insert the payments and move the period forward in one statement (data-modifying CTE)
      const { rows } = await db.query(
        `WITH due AS (
           SELECT id, price_monthly, current_period_end
           FROM subscriptions
           WHERE status = 'active' AND current_period_end <= $1
           FOR UPDATE
         ), paid AS (
           INSERT INTO payments (subscription_id, amount, period_start, period_end)
           SELECT id, price_monthly, current_period_end, (current_period_end + interval '1 month')::date FROM due
           RETURNING subscription_id
         )
         UPDATE subscriptions s SET current_period_end = (s.current_period_end + interval '1 month')::date
         FROM paid WHERE paid.subscription_id = s.id
         RETURNING s.id`,
        [day]
      );
      if (rows.length === 0) break;
      total += rows.length;
    }
    return total;
  });
  return json({ charged });
});
