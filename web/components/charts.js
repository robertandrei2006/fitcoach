// Tiny SVG charts (no chart library). They render on the server.
// Colors come only from tokens (stroke-mauve, fill-chart-bar, stroke-divider …), so both themes work.
// Every chart has an aria-label that says the numbers in words.

const label = (d) => new Date(`${d}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

// Line chart: points = [{ x: 'YYYY-MM-DD', y: number }]. Mauve 2.5 px line with an 8% area fill.
export function LineChart({ points, height = 160, unit = "", title = "Values" }) {
  if (!points || points.length < 2) {
    return <p className="py-8 text-center text-sm text-muted">Not enough data for a chart yet.</p>;
  }
  const W = 600, H = height, P = { l: 6, r: 6, t: 10, b: 4 };
  const ys = points.map((p) => p.y);
  let min = Math.min(...ys), max = Math.max(...ys);
  if (max - min < 1) { min -= 0.5; max += 0.5; }
  const pad = (max - min) * 0.12;
  min -= pad; max += pad;
  const x = (i) => P.l + (i * (W - P.l - P.r)) / (points.length - 1);
  const y = (v) => P.t + ((max - v) * (H - P.t - P.b)) / (max - min);
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.y).toFixed(1)}`).join(" ");
  const area = `${path} L${x(points.length - 1)},${H - P.b} L${x(0)},${H - P.b} Z`;
  const grid = [0.25, 0.5, 0.75].map((f) => P.t + f * (H - P.t - P.b));
  const mid = points[Math.floor((points.length - 1) / 2)];
  const summary = `${title} from ${label(points[0].x)} to ${label(points.at(-1).x)}: ${points[0].y}${unit} → ${points.at(-1).y}${unit}` +
    ` (lowest ${Math.min(...ys)}${unit}, highest ${Math.max(...ys)}${unit})`;

  return (
    <figure role="img" aria-label={summary} className="m-0">
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" aria-hidden="true">
      {grid.map((g) => <line key={g} x1={P.l} x2={W - P.r} y1={g} y2={g} className="stroke-divider" strokeWidth="1.5" />)}
      <line x1={P.l} x2={W - P.r} y1={H - P.b} y2={H - P.b} className="stroke-border" strokeWidth="1.5" />
      {/* the line, its area and the last dot are revealed from the left once, when the chart appears */}
      <g className="chart-reveal">
        <path d={area} className="fill-mauve" fillOpacity="0.08" />
        <path d={path} fill="none" className="stroke-mauve" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        {points.map((p, i) => (
          <circle key={p.x} cx={x(i)} cy={y(p.y)} r={i === points.length - 1 ? 6 : 8} className={i === points.length - 1 ? "fill-mauve" : "fill-transparent"} />
        ))}
      </g>
    </svg>
    <figcaption aria-hidden="true" className="mt-2 flex justify-between text-xs font-medium text-muted">
      <span>{label(points[0].x)}</span>
      {points.length > 2 && <span>{label(mid.x)}</span>}
      <span>{label(points.at(-1).x)}</span>
    </figcaption>
    </figure>
  );
}

// Bar chart with an optional goal line: bars = [{ x, y }]. Bars over the goal (+10%) and the last
// (current) bar are mauve, the rest `chart-bar`; the goal line is dashed cocoa with a cocoa label.
export function BarChart({ bars, target, height = 160, title = "Values", unit = "" }) {
  if (!bars || bars.length === 0) {
    return <p className="py-8 text-center text-sm text-muted">No data yet.</p>;
  }
  const W = 600, H = height, P = { l: 4, r: 4, t: 12, b: 2 };
  const max = Math.max(...bars.map((b) => b.y), target ?? 0) * 1.1 || 1;
  const bw = (W - P.l - P.r) / bars.length;
  const y = (v) => P.t + ((max - v) * (H - P.t - P.b)) / max;
  const avg = Math.round(bars.reduce((sum, b) => sum + b.y, 0) / bars.length);
  const above = target ? bars.filter((b) => b.y > target * 1.1).length : 0;
  const summary = `${title}, ${bars.length} days from ${label(bars[0].x)} to ${label(bars.at(-1).x)}: average ${avg}${unit}` +
    (target ? `, target ${Math.round(target)}${unit}, ${above} ${above === 1 ? "day" : "days"} more than 10% over` : "");

  const goalTop = target ? (y(target) / H) * 100 : null;
  return (
    <figure role="img" aria-label={summary} className="m-0">
    <div className="relative">
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" aria-hidden="true">
      {bars.map((b, i) => {
        const hot = (target && b.y > target * 1.1) || i === bars.length - 1;
        return (
          <rect key={b.x} x={P.l + i * bw + 2} y={y(b.y)} width={Math.max(bw - 4, 2)} height={Math.max(H - P.b - y(b.y), 0)} rx="4"
            className={hot ? "fill-mauve" : "fill-chart-bar"}
          />
        );
      })}
      {target ? (
        <line x1={P.l} x2={W - P.r} y1={y(target)} y2={y(target)} className="stroke-cocoa" strokeWidth="1.5" strokeDasharray="6 5" vectorEffect="non-scaling-stroke" />
      ) : null}
    </svg>
    {target ? (
      <span aria-hidden="true" className="absolute right-0 -translate-y-full rounded-full bg-cocoa px-2 py-0.5 text-[11px] font-bold text-on-cocoa tabular-nums"
        style={{ top: `${goalTop}%` }}>
        Goal {Math.round(target)}
      </span>
    ) : null}
    </div>
    <figcaption aria-hidden="true" className="mt-2 flex justify-between text-xs font-medium text-muted">
      <span>{label(bars[0].x)}</span>
      <span>{label(bars.at(-1).x)}</span>
    </figcaption>
    </figure>
  );
}

// Circular progress (calories eaten vs goal): mauve on the track, over the goal = alert.
// A new value animates (.ring-progress: stroke-dashoffset, a small SVG, no layout).
// The big number and its caption are HTML on top of the SVG (Fraunces number).
export function Ring({ value, max, size = 188, label: big, sublabel, stroke = 12 }) {
  const r = 86, c = 2 * Math.PI * r;
  const pct = max ? Math.min(value / max, 1) : 0;
  const over = max && value > max;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={`${big} ${sublabel ?? ""}`}>
      <svg width={size} height={size} viewBox="0 0 196 196" aria-hidden="true">
        <circle cx="98" cy="98" r={r} fill="none" className="stroke-track" strokeWidth={stroke} />
        {/* always drawn (so a first food animates from 0), invisible at 0: a round cap would show a dot */}
        <circle cx="98" cy="98" r={r} fill="none" className={`ring-progress ${over ? "stroke-alert" : "stroke-mauve"} ${pct > 0 ? "" : "opacity-0"}`}
          strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct)} transform="rotate(-90 98 98)" />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-0.5 text-center">
        <p className="font-display leading-none tabular-nums" style={{ fontSize: Math.round(size * 0.245) }}>{big}</p>
        {sublabel && <p className="px-6 text-[13px] font-medium text-muted">{sublabel}</p>}
      </div>
    </div>
  );
}

// Progress bar fill drawn with a transform, not a width: the fill is as wide as its track
// (class "bar-track", overflow hidden) and slides in from the left, so a new value animates without
// any layout work (.bar-fill in globals.css). fraction: 0..1 (clamped).
export const barStyle = (fraction) => ({ transform: `translateX(${(Math.min(Math.max(Number(fraction) || 0, 0), 1) - 1) * 100}%)` });

const MACRO_COLOR = { protein: "bg-protein", carbs: "bg-carbs", fat: "bg-fat" };

// One macro: label, a 5 px bar in the macro color, "98 / 120 g".
// macro = "protein" | "carbs" | "fat" (always shown in this order).
export function MacroBar({ name, macro, value, goal }) {
  const pct = goal ? Math.min((value / goal) * 100, 100) : 0;
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <p className="text-xs font-semibold text-muted">{name}</p>
      <div className="bar-track h-[5px] bg-track" role="progressbar" aria-label={name}
        aria-valuemin={0} aria-valuemax={goal || undefined} aria-valuenow={goal ? Math.round(Math.min(value, goal)) : undefined}
        aria-valuetext={`${Math.round(value)}${goal ? ` of ${goal}` : ""} g`}>
        <div className={`bar-fill h-[5px] ${MACRO_COLOR[macro] ?? "bg-mauve"}`} style={barStyle(pct / 100)} />
      </div>
      <p className="text-[13px] font-bold tabular-nums">
        {Math.round(value)}<span className="font-medium text-muted">{goal ? ` / ${goal}` : ""} g</span>
      </p>
    </div>
  );
}

// The three macro bars side by side
export function Macros({ totals, goal }) {
  return (
    <div className="grid w-full grid-cols-3 gap-3.5">
      <MacroBar name="Protein" macro="protein" value={totals.protein} goal={goal?.protein_g} />
      <MacroBar name="Carbs" macro="carbs" value={totals.carbs} goal={goal?.carbs_g} />
      <MacroBar name="Fat" macro="fat" value={totals.fat} goal={goal?.fat_g} />
    </div>
  );
}

// A few labeled bars (e.g. earnings per month), drawn with HTML so the labels stay readable at any size.
// bars: [{ key, label, value, text }] oldest first; the last bar (current) is mauve.
export function MonthBars({ bars, title = "Values", height = 220 }) {
  if (!bars || bars.length === 0) return <p className="py-8 text-center text-sm text-muted">No data yet.</p>;
  const max = Math.max(...bars.map((b) => b.value)) || 1;
  const summary = `${title}: ${bars.map((b) => `${b.label} ${b.text}`).join(", ")}`;
  return (
    <figure role="img" aria-label={summary} className="m-0">
      <div className="flex items-end gap-2 border-b border-border sm:gap-3" style={{ height }} aria-hidden="true">
        {bars.map((b, i) => {
          const last = i === bars.length - 1;
          return (
            <div key={b.key} className="flex h-full min-w-0 flex-1 flex-col justify-end gap-1.5">
              <span className={`truncate text-center text-xs font-bold tabular-nums ${last ? "text-mauve" : "text-text"}`}>{b.text}</span>
              <span className={`block rounded-t-xl ${last ? "bg-mauve" : "bg-chart-bar"}`} style={{ height: `${Math.max((b.value / max) * 78, 1.5)}%` }} />
            </div>
          );
        })}
      </div>
      <figcaption aria-hidden="true" className="mt-2 flex gap-2 sm:gap-3">
        {bars.map((b) => <span key={b.key} className="min-w-0 flex-1 truncate text-center text-xs font-semibold text-muted">{b.label}</span>)}
      </figcaption>
    </figure>
  );
}
