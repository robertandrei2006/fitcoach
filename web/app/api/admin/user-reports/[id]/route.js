import { transaction } from "@/lib/db";
import { route, json, readJson, HttpError } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { oneOf, str, idParam } from "@/lib/validate";

const ACTIONS = ["start_review", "dismiss", "resolve_no_action", "hide_content", "deactivate_user"];
const CONTENT_TABLE = { review_id: "reviews", transformation_id: "transformations", message_id: "messages" };

// PUT /api/admin/user-reports/<id> { action, note }
// One transaction: the action on the content / account + closing the ticket.
// Hiding content or deactivating an account also closes the other open
// reports about the same thing (duplicates).
export const PUT = route(async (request, { params }) => {
  const admin = await requireUser(["admin"]);
  const id = idParam((await params).id);
  const b = await readJson(request);
  const action = oneOf(b.action, "Action", ACTIONS);
  const note = str(b.note, "Note", { required: false, max: 1000 });

  const result = await transaction(async (db) => {
    const { rows } = await db.query("SELECT * FROM user_reports WHERE id = $1 FOR UPDATE", [id]);
    const r = rows[0];
    if (!r) throw new HttpError(404, "Report not found.");
    if (r.status === "resolved" || r.status === "dismissed") throw new HttpError(400, "This report is already closed.");

    if (action === "start_review") {
      await db.query("UPDATE user_reports SET status = 'in_review', handled_by = $2, admin_note = COALESCE($3, admin_note) WHERE id = $1",
        [id, admin.id, note]);
      return { closed: 1 };
    }
    if (action === "dismiss" || action === "resolve_no_action") {
      await db.query(
        `UPDATE user_reports SET status = $2, resolution = $3, admin_note = $4, handled_by = $5, handled_at = now() WHERE id = $1`,
        [id, action === "dismiss" ? "dismissed" : "resolved", action === "dismiss" ? null : "no_action", note, admin.id]
      );
      return { closed: 1 };
    }

    // Which column holds the target of this report
    const column = ["reported_user_id", "review_id", "transformation_id", "message_id"].find((c) => r[c] !== null);
    let resolution;
    if (action === "hide_content") {
      if (column === "reported_user_id") throw new HttpError(400, "An account cannot be hidden: deactivate it instead.");
      await db.query(`UPDATE ${CONTENT_TABLE[column]} SET hidden_at = now() WHERE id = $1`, [r[column]]);
      resolution = "content_hidden";
    } else {
      const owner = await db.query(
        `SELECT COALESCE($1::int, (SELECT client_id FROM reviews WHERE id = $2),
                (SELECT trainer_id FROM transformations WHERE id = $3),
                (SELECT sender_id FROM messages WHERE id = $4)) AS id`,
        [r.reported_user_id, r.review_id, r.transformation_id, r.message_id]
      );
      const ownerId = owner.rows[0].id;
      if (ownerId === admin.id) throw new HttpError(400, "You cannot deactivate your own account.");
      await db.query("UPDATE users SET is_active = FALSE WHERE id = $1", [ownerId]);
      await db.query("DELETE FROM sessions WHERE user_id = $1", [ownerId]); // logged out everywhere
      resolution = "account_deactivated";
    }

    // Close this ticket and every other open ticket about the same thing
    const closed = await db.query(
      `UPDATE user_reports SET status = 'resolved', resolution = $2, handled_by = $3, handled_at = now(),
              admin_note = CASE WHEN id = $1 THEN $4 ELSE COALESCE(admin_note, 'Closed together with report #' || $1) END
       WHERE status IN ('open', 'in_review')
         AND ${column} = $5
       RETURNING id`,
      [id, resolution, admin.id, note, r[column]]
    );
    return { closed: closed.rowCount };
  });
  return json(result);
});
