import { query, queryOne } from "./db";
import { HttpError } from "./http";

// ---------------------------------------------------------------------
// Moderation: users report accounts / reviews / transformations / chat
// messages; the admin handles every report like a ticket.
// ---------------------------------------------------------------------

export const TARGETS = {
  user: "reported_user_id",
  review: "review_id",
  transformation: "transformation_id",
  message: "message_id",
};
export const REASONS = ["spam", "inappropriate", "harassment", "fake", "other"];

// Who is responsible for the reported thing (the account that can be deactivated)
export async function targetOwner(type, id) {
  const sql = {
    user: "SELECT u.id AS owner_id, r.name AS role FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = $1",
    review: "SELECT client_id AS owner_id FROM reviews WHERE id = $1",
    transformation: "SELECT trainer_id AS owner_id FROM transformations WHERE id = $1",
    message: "SELECT m.sender_id AS owner_id, cv.client_id, cv.trainer_id FROM messages m JOIN conversations cv ON cv.id = m.conversation_id WHERE m.id = $1",
  }[type];
  const row = sql ? await queryOne(sql, [id]) : null;
  if (!row) throw new HttpError(404, "The reported item does not exist.");
  return row;
}

// Admin queue: every report with a preview of the reported thing, its owner,
// and how many open reports point to the same thing.
export function listReports(status) {
  return query(
    `SELECT r.*,
            rep.full_name AS reporter_name, rep.email AS reporter_email, h.full_name AS handled_by_name,
            CASE WHEN r.reported_user_id IS NOT NULL THEN 'user'
                 WHEN r.review_id IS NOT NULL THEN 'review'
                 WHEN r.transformation_id IS NOT NULL THEN 'transformation'
                 ELSE 'message' END AS target_type,
            COALESCE(r.reported_user_id, rv.client_id, tr.trainer_id, m.sender_id) AS owner_id,
            ow.full_name AS owner_name, ow.email AS owner_email, ow.is_active AS owner_active,
            ru.full_name AS reported_user_name,
            rv.rating AS review_rating, rv.comment AS review_comment, rvt.full_name AS review_trainer,
            tr.title AS transformation_title, tr.trainer_id AS transformation_trainer_id,
            m.body AS message_body, m.checkin_id AS message_checkin,
            COALESCE(rv.hidden_at, tr.hidden_at, m.hidden_at) AS content_hidden_at,
            (SELECT count(*) FROM user_reports o
              WHERE o.status IN ('open', 'in_review')
                AND o.reported_user_id IS NOT DISTINCT FROM r.reported_user_id
                AND o.review_id IS NOT DISTINCT FROM r.review_id
                AND o.transformation_id IS NOT DISTINCT FROM r.transformation_id
                AND o.message_id IS NOT DISTINCT FROM r.message_id) AS open_on_target
     FROM user_reports r
     JOIN users rep ON rep.id = r.reporter_id
     LEFT JOIN users h  ON h.id = r.handled_by
     LEFT JOIN users ru ON ru.id = r.reported_user_id
     LEFT JOIN reviews rv ON rv.id = r.review_id
     LEFT JOIN users rvt ON rvt.id = rv.trainer_id
     LEFT JOIN transformations tr ON tr.id = r.transformation_id
     LEFT JOIN messages m ON m.id = r.message_id
     LEFT JOIN users ow ON ow.id = COALESCE(r.reported_user_id, rv.client_id, tr.trainer_id, m.sender_id)
     WHERE ($1::text = 'all' OR ($1 = 'open' AND r.status IN ('open', 'in_review')) OR r.status = $1)
     ORDER BY CASE r.status WHEN 'open' THEN 0 WHEN 'in_review' THEN 1 ELSE 2 END,
              CASE WHEN r.status IN ('open', 'in_review') THEN r.created_at END ASC,
              r.handled_at DESC NULLS LAST
     LIMIT 200`,
    [status]
  );
}

export async function openReportsCount() {
  const row = await queryOne("SELECT count(*)::int AS n FROM user_reports WHERE status IN ('open', 'in_review')");
  return row.n;
}

// The reports a user sent, with their status (the user's "tickets")
export function myReports(userId) {
  return query(
    `SELECT r.id, r.reason, r.status, r.resolution, r.admin_note, r.created_at, r.handled_at,
            CASE WHEN r.reported_user_id IS NOT NULL THEN 'Account: ' || u.full_name
                 WHEN r.review_id IS NOT NULL THEN 'Review'
                 WHEN r.transformation_id IS NOT NULL THEN 'Transformation: ' || COALESCE(tr.title, '')
                 ELSE 'Chat message' END AS target_label
     FROM user_reports r
     LEFT JOIN users u ON u.id = r.reported_user_id
     LEFT JOIN transformations tr ON tr.id = r.transformation_id
     WHERE r.reporter_id = $1
     ORDER BY r.created_at DESC`,
    [userId]
  );
}
