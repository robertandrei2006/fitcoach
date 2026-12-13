import { queryOne } from "@/lib/db";
import { route, json } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { saveUpload, deleteStored } from "@/lib/files";
import { str, int } from "@/lib/validate";

// multipart/form-data: title, description, duration_weeks, before (file), after (file)
export const POST = route(async (request) => {
  const user = await requireUser(["trainer"]);
  const form = await request.formData();
  const title = str(form.get("title"), "Title", { max: 100 });
  const description = str(form.get("description"), "Description", { required: false, max: 1000 });
  const weeks = int(form.get("duration_weeks"), "Duration", { required: false, min: 1, max: 260 });

  const before = await saveUpload(form.get("before"), `tr-${user.id}-before`);
  let after;
  try {
    after = await saveUpload(form.get("after"), `tr-${user.id}-after`);
    const row = await queryOne(
      `INSERT INTO transformations (trainer_id, title, description, duration_weeks, before_photo_path, after_photo_path)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [user.id, title, description, weeks, before, after]
    );
    return json({ id: row.id }, 201);
  } catch (err) {
    await deleteStored(before);
    if (after) await deleteStored(after);
    throw err;
  }
});
