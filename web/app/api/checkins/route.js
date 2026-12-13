import { transaction } from "@/lib/db";
import { route, json, HttpError } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { resolveClientId } from "@/lib/access";
import { getCheckins } from "@/lib/data";
import { saveUpload, deleteStored } from "@/lib/files";
import { str, num, today } from "@/lib/validate";

const POSES = ["front", "side", "back"];

export const GET = route(async (request) => {
  const user = await requireUser();
  const clientId = await resolveClientId(user, new URL(request.url).searchParams.get("client_id"));
  return json({ checkins: await getCheckins(clientId) });
});

// multipart/form-data: photo_front, photo_side, photo_back (at least one), weight_kg, note
// One transaction: check-in + photos (+ today's weigh-in). The database trigger
// trg_checkins_to_chat then posts the check-in in the chat with the trainer.
export const POST = route(async (request) => {
  const user = await requireUser(["client"]);
  const clientId = await resolveClientId(user);
  const form = await request.formData();
  const weight = num(form.get("weight_kg"), "Weight", { required: false, min: 30, max: 300 });
  const note = str(form.get("note"), "Note", { required: false, max: 500 });

  const files = POSES.map((pose) => [pose, form.get(`photo_${pose}`)]).filter(([, f]) => f && typeof f !== "string" && f.size > 0);
  if (files.length === 0) throw new HttpError(400, "Add at least one photo.");

  // Save the files first; if the database part fails they are removed again
  const saved = [];
  try {
    for (const [pose, file] of files) saved.push([pose, await saveUpload(file, `checkin-${clientId}-${pose}`)]);

    const result = await transaction(async (db) => {
      const { rows } = await db.query(
        "INSERT INTO checkins (client_id, weight_kg, note) VALUES ($1, $2, $3) RETURNING id",
        [clientId, weight, note]
      );
      const checkinId = rows[0].id;
      for (const [pose, path] of saved) {
        await db.query("INSERT INTO checkin_photos (checkin_id, file_path, pose) VALUES ($1, $2, $3)", [checkinId, path, pose]);
      }
      if (weight !== null) {
        await db.query(
          `INSERT INTO body_weight_logs (client_id, weight_kg, log_date) VALUES ($1, $2, $3)
           ON CONFLICT (client_id, log_date) DO UPDATE SET weight_kg = EXCLUDED.weight_kg`,
          [clientId, weight, today()]
        );
      }
      // Was it posted in the chat by the trigger?
      const posted = await db.query("SELECT conversation_id FROM messages WHERE checkin_id = $1", [checkinId]);
      return { checkin_id: checkinId, conversation_id: posted.rows[0]?.conversation_id ?? null };
    });
    return json(result, 201);
  } catch (err) {
    for (const [, path] of saved) await deleteStored(path);
    throw err;
  }
});
