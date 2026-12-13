import { queryOne } from "@/lib/db";
import { route, json, readJson } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { int, str } from "@/lib/validate";

// A client writes (or rewrites) his review of a trainer.
// The database trigger rejects it if he was never subscribed to that trainer,
// and another trigger recomputes trainer_profiles.rating_avg.
export const POST = route(async (request) => {
  const user = await requireUser(["client"]);
  const b = await readJson(request);
  const review = await queryOne(
    `INSERT INTO reviews (client_id, trainer_id, rating, comment)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (client_id, trainer_id) DO UPDATE
        SET rating = EXCLUDED.rating, comment = EXCLUDED.comment, created_at = now()
     RETURNING *`,
    [user.id, int(b.trainer_id, "Trainer"), int(b.rating, "Rating", { min: 1, max: 5 }),
     str(b.comment, "Comment", { required: false, max: 1000 })]
  );
  return json({ review }, 201);
});
