import { route, json, readJson, HttpError } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { getActiveSubscription, trainerHasClient } from "@/lib/access";
import { listConversations, getOrCreateConversation } from "@/lib/chat";

// GET /api/conversations -> my conversations with last message and unread count
export const GET = route(async () => {
  const user = await requireUser(["client", "trainer"]);
  return json({ conversations: await listConversations(user) });
});

// POST /api/conversations -> open (or create) the conversation
//   client:  with his current trainer
//   trainer: with body.client_id (must be his active client)
export const POST = route(async (request) => {
  const user = await requireUser(["client", "trainer"]);
  let clientId, trainerId;
  if (user.role === "client") {
    const sub = await getActiveSubscription(user.id);
    if (!sub?.trainer_id) throw new HttpError(403, "You need a trainer to use the chat.");
    [clientId, trainerId] = [user.id, sub.trainer_id];
  } else {
    clientId = Number((await readJson(request)).client_id);
    if (!(await trainerHasClient(user.id, clientId))) throw new HttpError(404, "Client not found.");
    trainerId = user.id;
  }
  const cv = await getOrCreateConversation(clientId, trainerId);
  return json({ id: cv.id });
});
