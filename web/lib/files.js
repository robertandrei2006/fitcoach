import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { HttpError } from "./http";

// Photos are stored on disk; the database stores only the relative path:
//   "uploads/<random>.jpg"   -> files uploaded by users (not committed to Git)
//   "fixtures/<name>.svg"    -> placeholder images used by the test data
const ROOT = process.cwd(); // the web/ folder
const DIRS = { uploads: path.join(ROOT, "uploads"), fixtures: path.join(ROOT, "fixtures") };

const TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
};
const CONTENT_TYPE = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", heic: "image/heic", svg: "image/svg+xml" };
const MAX_BYTES = 10 * 1024 * 1024; // 10 MB (phone photos)

// Saves an uploaded File (from request.formData()) and returns its relative path.
export async function saveUpload(file, prefix) {
  if (!file || typeof file === "string" || file.size === 0) throw new HttpError(400, "Please choose a photo.");
  const ext = TYPES[file.type];
  if (!ext) throw new HttpError(400, "Only JPG, PNG, WEBP or HEIC photos are accepted.");
  if (file.size > MAX_BYTES) throw new HttpError(400, "The photo is larger than 10 MB.");

  await fs.mkdir(DIRS.uploads, { recursive: true });
  const name = `${prefix}-${crypto.randomUUID()}.${ext}`;
  await fs.writeFile(/*turbopackIgnore: true*/ path.join(DIRS.uploads, name), Buffer.from(await file.arrayBuffer()));
  return `uploads/${name}`;
}

// Maps a stored relative path to an absolute path, refusing anything outside
// the two allowed folders (protection against "../../" path traversal).
function resolveStored(relPath) {
  const [folder, ...rest] = String(relPath).split("/");
  const base = DIRS[folder];
  if (!base) throw new HttpError(404, "File not found.");
  const full = path.resolve(base, rest.join("/"));
  if (!full.startsWith(base + path.sep)) throw new HttpError(404, "File not found.");
  return full;
}

// Builds an HTTP response with the image bytes
export async function fileResponse(relPath, { isPublic = false } = {}) {
  const full = resolveStored(relPath);
  let data;
  try {
    data = await fs.readFile(/*turbopackIgnore: true*/ full);
  } catch {
    throw new HttpError(404, "File not found.");
  }
  const ext = path.extname(full).slice(1).toLowerCase();
  return new Response(data, {
    headers: {
      "Content-Type": CONTENT_TYPE[ext] ?? "application/octet-stream",
      "Cache-Control": isPublic ? "public, max-age=86400" : "private, max-age=3600",
    },
  });
}

// Deletes an uploaded file (fixtures are never deleted)
export async function deleteStored(relPath) {
  if (!String(relPath).startsWith("uploads/")) return;
  try {
    await fs.unlink(/*turbopackIgnore: true*/ resolveStored(relPath));
  } catch {
    /* already gone */
  }
}
