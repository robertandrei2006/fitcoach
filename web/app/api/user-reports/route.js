import { queryOne } from "@/lib/db";
import { route, json, readJson, HttpError } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { TARGETS, REASONS, targetOwner, myReports } from "@/lib/moderation";
import { oneOf, int, str } from "@/lib/validate";

// GET /api/user-reports -> the reports I sent and their status
export const GET = route(async () => {
  const user = await requireUser(["client", "trainer"]);
  return json({ reports: await myReports(user.id) });
});

// POST /api/user-reports { target_type, target_id, reason, details }
export const POST = route(async (request) => {
  const user = await requireUser(["client", "trainer"]);
  const b = await readJson(request);
  const type = oneOf(b.target_type, "Type", Object.keys(TARGETS));
  const targetId = int(b.target_id, "Target");
  const reason = oneOf(b.reason, "Reason", REASONS);
  const details = str(b.details, "Details", { required: false, max: 1000 });

  const target = await targetOwner(type, targetId);
  if (target.owner_id === user.id) throw new HttpError(400, "You cannot report yourself or your own content.");
  if (type === "user" && target.role === "admin") throw new HttpError(400, "This account cannot be reported.");
  if (type === "message" && user.id !== target.client_id && user.id !== target.trainer_id) {
    throw new HttpError(404, "The reported item does not exist.");
  }

  try {
    const report = await queryOne(
      `INSERT INTO user_reports (reporter_id, ${TARGETS[type]}, reason, details)
       VALUES ($1, $2, $3, $4) RETURNING id, status`,
      [user.id, targetId, reason, details]
    );
    return json({ report }, 201);
  } catch (err) {
    // partial unique index user_reports_one_open_per_target
    if (err.code === "23505") throw new HttpError(409, "You already reported this. The admin is looking into it.");
    throw err;
  }
});
