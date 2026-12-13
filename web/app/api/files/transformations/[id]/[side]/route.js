import { queryOne } from "@/lib/db";
import { route, HttpError } from "@/lib/http";
import { fileResponse } from "@/lib/files";
import { idParam } from "@/lib/validate";

// Transformation photos are public (shown on the trainer profile).
export const GET = route(async (request, { params }) => {
  const { id, side } = await params;
  if (side !== "before" && side !== "after") throw new HttpError(404, "Not found.");
  const row = await queryOne(
    "SELECT before_photo_path, after_photo_path FROM transformations WHERE id = $1",
    [idParam(id)]
  );
  if (!row) throw new HttpError(404, "Not found.");
  return fileResponse(side === "before" ? row.before_photo_path : row.after_photo_path, { isPublic: true });
});
