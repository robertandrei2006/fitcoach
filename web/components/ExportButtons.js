import { Icon } from "@/components/icons";

// Links to /api/reports/<report>?format=csv|xlsx|pdf (the browser downloads the file)
export default function ExportButtons({ report, params = {} }) {
  const qs = (format) => new URLSearchParams({ ...params, format }).toString();
  return (
    <div className="flex flex-wrap gap-2">
      <a href={`/api/reports/${report}?${qs("pdf")}`} className="btn-secondary btn-sm"><Icon name="download" size={15} />PDF</a>
      <a href={`/api/reports/${report}?${qs("xlsx")}`} className="btn-secondary btn-sm">Excel</a>
      <a href={`/api/reports/${report}?${qs("csv")}`} className="btn-secondary btn-sm">CSV</a>
    </div>
  );
}
