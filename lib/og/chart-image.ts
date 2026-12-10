import type { Candle } from "@/lib/providers/types";

/**
 * Geometry for the story chart image (Mizaan 2.0 §7.1). PURE: from stored
 * daily closes and the story's date to SVG points inside a box. Null when
 * there are too few closes to draw an honest line.
 */
export interface ChartGeometry {
  /** SVG polyline points. */
  line: string;
  /** Closed SVG path under the line. */
  area: string;
  /** The story's date on the line, when it falls inside the range. */
  marker: { x: number; y: number; label: string } | null;
  /** "to 9 Dec 2026". */
  lastLabel: string;
}

export const MIN_CLOSES = 20;

const DATE = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export function chartGeometry(
  candles: readonly Candle[],
  event: string | null,
  box: { x0: number; x1: number; y0: number; y1: number },
): ChartGeometry | null {
  const pts = candles
    .map((c) => ({ t: Date.parse(c.t), c: c.c }))
    .filter((p) => Number.isFinite(p.t) && Number.isFinite(p.c))
    .sort((a, b) => a.t - b.t);
  if (pts.length < MIN_CLOSES) return null;
  const t0 = pts[0]!.t;
  const t1 = pts.at(-1)!.t;
  const lo = Math.min(...pts.map((p) => p.c));
  const hi = Math.max(...pts.map((p) => p.c));
  const span = hi - lo || 1;
  const x = (t: number) => box.x0 + ((t - t0) / (t1 - t0 || 1)) * (box.x1 - box.x0);
  const y = (v: number) => box.y1 - ((v - lo) / span) * (box.y1 - box.y0);
  const xy = pts.map((p) => [Math.round(x(p.t)), Math.round(y(p.c))] as const);
  const line = xy.map(([a, b]) => `${a},${b}`).join(" ");
  const area = `M${xy[0]![0]},${box.y1} L${xy.map(([a, b]) => `${a},${b}`).join(" L")} L${xy.at(-1)![0]},${box.y1} Z`;

  let marker: ChartGeometry["marker"] = null;
  const et =
    event && /^\d{4}-\d{2}-\d{2}$/.test(event) ? Date.parse(`${event}T00:00:00Z`) : NaN;
  if (Number.isFinite(et) && et >= t0 && et <= t1 + 86_400_000) {
    // The last close on or before the story's day (or the first after it).
    let i = pts.findIndex((p) => p.t > et + 86_399_999);
    i = i === -1 ? pts.length - 1 : Math.max(0, i - 1);
    marker = {
      x: xy[i]![0],
      y: xy[i]![1],
      label: DATE.format(new Date(et)),
    };
  }
  return { line, area, marker, lastLabel: `to ${DATE.format(new Date(t1))}` };
}
