import { query, queryOne } from "./db";
import { HttpError } from "./http";

// ---------------------------------------------------------------------
// Chat between a client and his trainer.
// A conversation belongs to one (client, trainer) pair. Both can read it;
// writing needs an ACTIVE subscription between them.
// Check-in messages are created by the database trigger trg_checkins_to_chat.
// ---------------------------------------------------------------------

// The conversation of the client with his current trainer (created if missing)
export async function getOrCreateConversation(clientId, trainerId) {
  await query(
    `INSERT INTO conversations (client_id, trainer_id) VALUES ($1, $2)
     ON CONFLICT (client_id, trainer_id) DO NOTHING`,
    [clientId, trainerId]
  );
  return queryOne("SELECT * FROM conversations WHERE client_id = $1 AND trainer_id = $2", [clientId, trainerId]);
}

// Loads a conversation the user takes part in; adds "me" (client|trainer) and the other person's name
export async function loadConversation(user, id) {
  const cv = await queryOne(
    `SELECT cv.*, c.full_name AS client_name, t.full_name AS trainer_name,
            EXISTS (SELECT 1 FROM subscriptions s WHERE s.client_id = cv.client_id
                    AND s.trainer_id = cv.trainer_id AND s.status = 'active') AS is_active
     FROM conversations cv
     JOIN users c ON c.id = cv.client_id
     JOIN users t ON t.id = cv.trainer_id
     WHERE cv.id = $1`,
    [id]
  );
  if (!cv || (user.id !== cv.client_id && user.id !== cv.trainer_id)) throw new HttpError(404, "Conversation not found.");
  const me = user.id === cv.client_id ? "client" : "trainer";
  return { ...cv, me, other_name: me === "client" ? cv.trainer_name : cv.client_name };
}

// Messages (after a given id, for polling) with the check-in data attached
export function listMessages(conversationId, afterId = 0, limit = 200) {
  return query(
    `SELECT * FROM (
       SELECT m.id, m.sender_id, m.created_at, m.checkin_id,
              (m.hidden_at IS NOT NULL) AS hidden,
              CASE WHEN m.hidden_at IS NULL THEN m.body END AS body,      -- removed by a moderator
              CASE WHEN c.id IS NULL OR m.hidden_at IS NOT NULL THEN NULL ELSE json_build_object(
                'id', c.id, 'weight_kg', c.weight_kg,
                'photos', (SELECT COALESCE(json_agg(json_build_object('id', p.id, 'pose', p.pose) ORDER BY p.pose), '[]')
                           FROM checkin_photos p WHERE p.checkin_id = c.id)
              ) END AS checkin
       FROM messages m
       LEFT JOIN checkins c ON c.id = m.checkin_id
       WHERE m.conversation_id = $1 AND m.id > $2
       ORDER BY m.id DESC
       LIMIT $3
     ) last ORDER BY id`,
    [conversationId, afterId, limit]
  );
}

export function markRead(cv) {
  const column = cv.me === "client" ? "client_last_read_at" : "trainer_last_read_at";
  return query(`UPDATE conversations SET ${column} = now() WHERE id = $1`, [cv.id]);
}

// All conversations of a user with the last message and the unread count
export function listConversations(user) {
  const isClient = user.role === "client";
  return query(
    `SELECT cv.id, cv.client_id, cv.trainer_id,
            o.full_name AS other_name,
            CASE WHEN last.hidden_at IS NULL THEN last.body ELSE 'Message removed' END AS last_body,
            last.checkin_id AS last_checkin, last.created_at AS last_at,
            (SELECT count(*) FROM messages m
              WHERE m.conversation_id = cv.id AND m.sender_id <> $1
                AND m.created_at > ${isClient ? "cv.client_last_read_at" : "cv.trainer_last_read_at"}) AS unread,
            EXISTS (SELECT 1 FROM subscriptions s WHERE s.client_id = cv.client_id
                    AND s.trainer_id = cv.trainer_id AND s.status = 'active') AS is_active
     FROM conversations cv
     JOIN users o ON o.id = ${isClient ? "cv.trainer_id" : "cv.client_id"}
     LEFT JOIN LATERAL (SELECT body, checkin_id, created_at, hidden_at FROM messages
                        WHERE conversation_id = cv.id ORDER BY id DESC LIMIT 1) last ON TRUE
     WHERE ${isClient ? "cv.client_id" : "cv.trainer_id"} = $1
     ORDER BY last.created_at DESC NULLS LAST`,
    [user.id]
  );
}

// Total unread messages (badge in the navigation)
export async function unreadTotal(user) {
  if (user.role !== "client" && user.role !== "trainer") return 0;
  const isClient = user.role === "client";
  const row = await queryOne(
    `SELECT count(*)::int AS n
     FROM conversations cv JOIN messages m ON m.conversation_id = cv.id
     WHERE ${isClient ? "cv.client_id" : "cv.trainer_id"} = $1
       AND m.sender_id <> $1
       AND m.created_at > ${isClient ? "cv.client_last_read_at" : "cv.trainer_last_read_at"}`,
    [user.id]
  );
  return row.n;
}
