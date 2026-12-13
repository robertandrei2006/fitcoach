import { transaction } from "@/lib/db";
import { route, json, readJson, HttpError } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { oneOf, int, today } from "@/lib/validate";

// Simulated checkout. In ONE transaction:
//   1. the current active subscription (if any) is cancelled
//   2. a new subscription is created (price copied from the trainer / platform settings)
//   3. the first monthly payment is inserted; the trigger trg_payments_split
//      computes the platform commission and the trainer's share.
// No card data is collected: the payment is simulated.
export const POST = route(async (request) => {
  const user = await requireUser(["client"]);
  const b = await readJson(request);
  const type = oneOf(b.type, "Plan", ["WITH_TRAINER", "TOOLS_ONLY"]);
  const startDate = today();

  const result = await transaction(async (db) => {
    let price;
    let trainerId = null;
    if (type === "WITH_TRAINER") {
      trainerId = int(b.trainer_id, "Trainer");
      const { rows } = await db.query(
        `SELECT tp.price_monthly FROM trainer_profiles tp JOIN users u ON u.id = tp.user_id
         WHERE tp.user_id = $1 AND tp.accepting_clients AND u.is_active`,
        [trainerId]
      );
      if (!rows[0]) throw new HttpError(400, "This trainer is not accepting new clients.");
      price = rows[0].price_monthly;
    } else {
      const { rows } = await db.query("SELECT tools_only_price FROM platform_settings WHERE id = 1");
      price = rows[0].tools_only_price;
    }

    // FOR UPDATE locks the row: two checkouts at the same time cannot both succeed
    await db.query(
      `UPDATE subscriptions SET status = 'cancelled', cancelled_at = now()
       WHERE id = (SELECT id FROM subscriptions WHERE client_id = $1 AND status = 'active' FOR UPDATE)`,
      [user.id]
    );

    const { rows: subRows } = await db.query(
      `INSERT INTO subscriptions (client_id, trainer_id, type, price_monthly, started_at, current_period_end)
       VALUES ($1, $2, $3, $4, $5, ($5::date + interval '1 month')::date)
       RETURNING *`,
      [user.id, trainerId, type, price, startDate]
    );
    const sub = subRows[0];

    const { rows: payRows } = await db.query(
      `INSERT INTO payments (subscription_id, amount, period_start, period_end)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [sub.id, price, sub.started_at, sub.current_period_end]
    );

    // A trainer always starts with a check-in schedule (every 7 days) for a new client
    if (trainerId) {
      await db.query(
        `INSERT INTO checkin_schedules (client_id, trainer_id, every_n_days, start_date)
         VALUES ($1, $2, 7, $3)
         ON CONFLICT (client_id) DO UPDATE SET trainer_id = EXCLUDED.trainer_id, start_date = EXCLUDED.start_date`,
        [user.id, trainerId, startDate]
      );
    }
    return { subscription: sub, payment: payRows[0] };
  });

  return json(result, 201);
});
