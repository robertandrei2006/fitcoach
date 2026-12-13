import { queryOne } from "@/lib/db";
import { route, json, readJson } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { num } from "@/lib/validate";

// Commission and tools-only price. Old payments keep the percentage they were
// created with (it is stored on every payment).
export const PUT = route(async (request) => {
  await requireUser(["admin"]);
  const b = await readJson(request);
  const settings = await queryOne(
    `UPDATE platform_settings SET commission_pct = $1, tools_only_price = $2, updated_at = now()
     WHERE id = 1 RETURNING *`,
    [num(b.commission_pct, "Commission", { min: 0, max: 100 }), num(b.tools_only_price, "Tools-only price", { min: 1, max: 10000 })]
  );
  return json({ settings });
});
