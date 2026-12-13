import { queryOne } from "./db";
import { HttpError } from "./http";
import { today } from "./validate";

// ---------------------------------------------------------------------
// Authorization rules that depend on data (not only on the role):
//  - a client sees only his own data
//  - a trainer sees only clients with an ACTIVE subscription to him
//  - the admin sees everything
// ---------------------------------------------------------------------

export function getActiveSubscription(clientId) {
  return queryOne(
    `SELECT s.*, u.full_name AS trainer_name
     FROM subscriptions s
     LEFT JOIN users u ON u.id = s.trainer_id
     WHERE s.client_id = $1 AND s.status = 'active'`,
    [clientId]
  );
}

// The client tools (diary, workouts, progress) need an active subscription.
export async function requireActiveSubscription(clientId) {
  const sub = await getActiveSubscription(clientId);
  if (!sub) throw new HttpError(402, "You need an active subscription to use this feature.");
  return sub;
}

export async function trainerHasClient(trainerId, clientId) {
  const row = await queryOne(
    `SELECT 1 FROM subscriptions
     WHERE trainer_id = $1 AND client_id = $2 AND status = 'active'`,
    [trainerId, clientId]
  );
  return Boolean(row);
}

// Can `user` read/write the tracking data of `clientId`?
export async function canAccessClient(user, clientId) {
  if (user.role === "admin") return true;
  if (user.role === "client") return user.id === clientId;
  if (user.role === "trainer") return trainerHasClient(user.id, clientId);
  return false;
}

export async function assertClientAccess(user, clientId) {
  if (!(await canAccessClient(user, clientId))) throw new HttpError(404, "Client not found.");
}

// Resolves which client a request is about:
//  - a client always works on himself (any client_id sent is ignored)
//  - a trainer / admin must send client_id and must have access to him
export async function resolveClientId(user, requestedId) {
  if (user.role === "client") {
    await requireActiveSubscription(user.id);
    return user.id;
  }
  const clientId = Number(requestedId);
  if (!Number.isInteger(clientId)) throw new HttpError(400, "client_id is required.");
  await assertClientAccess(user, clientId);
  return clientId;
}

// The nutrition goal in force on a given date
export function getNutritionGoal(clientId, onDate = today()) {
  return queryOne(
    `SELECT * FROM nutrition_goals
     WHERE client_id = $1 AND valid_from <= $2
     ORDER BY valid_from DESC LIMIT 1`,
    [clientId, onDate]
  );
}

export async function getSettings() {
  return queryOne("SELECT * FROM platform_settings WHERE id = 1");
}
