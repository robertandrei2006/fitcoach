import { queryOne } from "@/lib/db";
import { route, json, readJson, HttpError } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { loadConversation, listMessages, markRead } from "@/lib/chat";
import { idParam, str } from "@/lib/validate";

// GET /api/conversations/12/messages?after=345
// Returns the messages newer than "after" (the page polls every few seconds)
// and marks the conversation as read for the current user.
export const GET = route(async (request, { params }) => {
  const user = await requireUser(["client", "trainer"]);
  const cv = await loadConversation(user, idParam((await params).id));
  const after = Number(new URL(request.url).searchParams.get("after")) || 0;
  const messages = await listMessages(cv.id, after);
  await markRead(cv);
  return json({ messages, is_active: cv.is_active });
});

// POST -> send a text message (only while the subscription is active)
export const POST = route(async (request, { params }) => {
  const user = await requireUser(["client", "trainer"]);
  const cv = await loadConversation(user, idParam((await params).id));
  if (!cv.is_active) throw new HttpError(403, "This coaching relationship has ended: the chat is read-only.");
  const body = str((await readJson(request)).body, "Message", { max: 2000 });
  const message = await queryOne(
    `INSERT INTO messages (conversation_id, sender_id, body) VALUES ($1, $2, $3)
     RETURNING id, sender_id, body, created_at, checkin_id, NULL::json AS checkin`,
    [cv.id, user.id, body]
  );
  await markRead(cv);
  return json({ message }, 201);
});
