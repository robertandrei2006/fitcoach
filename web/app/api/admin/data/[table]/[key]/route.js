import { route, json, readJson } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { updateRow, deleteRow } from "@/lib/admin-crud";

export const PUT = route(async (request, { params }) => {
  await requireUser(["admin"]);
  const { table, key } = await params;
  return json({ row: await updateRow(table, decodeURIComponent(key), await readJson(request)) });
});

export const DELETE = route(async (request, { params }) => {
  await requireUser(["admin"]);
  const { table, key } = await params;
  return json({ row: await deleteRow(table, decodeURIComponent(key)) });
});
