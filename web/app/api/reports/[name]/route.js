import { route, HttpError } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { REPORTS, toCsv, toXlsx, toPdf } from "@/lib/reports";
import { today } from "@/lib/validate";

const TYPES = {
  csv: "text/csv; charset=utf-8",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pdf: "application/pdf",
};

// GET /api/reports/<name>?format=csv|xlsx|pdf[&client_id=..][&trainer_id=..]
export const GET = route(async (request, { params }) => {
  const { name } = await params;
  const report = REPORTS[name];
  if (!report) throw new HttpError(404, "Unknown report.");
  const user = await requireUser(report.roles);

  const sp = new URL(request.url).searchParams;
  const format = sp.get("format") || "csv";
  if (!TYPES[format]) throw new HttpError(400, "Format must be csv, xlsx or pdf.");

  const { subtitle, rows } = await report.load(user, sp);
  const body =
    format === "csv" ? toCsv(report, rows)
    : format === "xlsx" ? await toXlsx(report, rows, subtitle)
    : await toPdf(report, rows, subtitle);

  return new Response(body, {
    headers: {
      "Content-Type": TYPES[format],
      "Content-Disposition": `attachment; filename="${name}-${today()}.${format}"`,
    },
  });
});
