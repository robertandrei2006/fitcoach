import { queryOne } from "@/lib/db";
import { route, HttpError } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { canAccessClient } from "@/lib/access";
import { fileResponse } from "@/lib/files";
import { idParam } from "@/lib/validate";

// Check-in photos are private: only the client, his current trainer and the admin.
export const GET = route(async (request, { params }) => {
  const user = await requireUser();
  const photo = await queryOne(
    `SELECT c.client_id, p.file_path FROM checkin_photos p JOIN checkins c ON c.id = p.checkin_id WHERE p.id = $1`,
    [idParam((await params).id)]
  );
  if (!photo || !(await canAccessClient(user, photo.client_id))) throw new HttpError(404, "Photo not found.");
  return fileResponse(photo.file_path);
});
