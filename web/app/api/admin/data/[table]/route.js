import { route, json, readJson } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { listRows, createRow } from "@/lib/admin-crud";

export const GET = route(async (request, { params }) => {
  await requireUser(["admin"]);
  const sp = new URL(request.url).searchParams;
  return json(await listRows((await params).table, { page: Number(sp.get("page")) || 1, q: sp.get("q") || "" }));
});

export const POST = route(async (request, { params }) => {
  await requireUser(["admin"]);
  return json({ row: await createRow((await params).table, await readJson(request)) }, 201);
});
