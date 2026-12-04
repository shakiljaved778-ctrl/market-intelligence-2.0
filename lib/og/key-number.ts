/**
 * v3 Phase 7A (`seoV3`, brief §12.2): the "key number" on a story's share
 * image — the stored move of a market the story names (e.g. Brent −0.51%),
 * the date it refers to, and a mini chart of its recent stored values. PURE.
 *
 * Every value travels in the image URL from the story page, which reads it
 * from stored data; the image route only validates and draws. A card that is
 * shared later still states the date its number refers to.
 */
export interface KeyNumber {
  /** Market label, e.g. "Brent crude". */
  label: string;
  /** Percentage move (currency-neutral, never converted). */
  pct: number;
  /** YYYY-MM-DD the move refers to. */
  date: string;
  /** Recent stored values, oldest first (2–40 points), or empty. */
  spark: number[];
}

const MAX_POINTS = 40;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** PURE: keep at most `max` points, evenly spaced, always keeping the last. */
export function downsample(values: number[], max = MAX_POINTS): number[] {
  if (values.length <= max) return values;
  const step = (values.length - 1) / (max - 1);
  return Array.from({ length: max }, (_, i) => values[Math.round(i * step)] as number);
}

/** PURE: the query parameters for a key number (added to the /api/og URL). */
export function keyNumberParams(k: KeyNumber): Record<string, string> {
  const out: Record<string, string> = {
    n: k.label.slice(0, 40),
    p: k.pct.toFixed(2),
    d: k.date,
  };
  const pts = downsample(k.spark);
  if (pts.length > 1) out.s = pts.map((v) => Number(v.toPrecision(6))).join(",");
  return out;
}

/** PURE: read a key number back from the query, or null if anything is off. */
export function parseKeyNumber(q: URLSearchParams): KeyNumber | null {
  const label = q.get("n")?.trim();
  const pct = Number(q.get("p"));
  const date = q.get("d") ?? "";
  if (!label || label.length > 40 || !Number.isFinite(pct) || Math.abs(pct) > 100) {
    return null;
  }
  if (!DATE_RE.test(date) || Number.isNaN(Date.parse(date))) return null;
  const raw = q.get("s");
  const spark = raw
    ? raw
        .split(",")
        .slice(0, MAX_POINTS)
        .map(Number)
        .filter((v) => Number.isFinite(v))
    : [];
  return { label, pct, date, spark: spark.length > 1 ? spark : [] };
}

/** PURE: "▲ +0.56%", "▼ −0.51%" or "– 0.00%" (glyph, sign and figure from one number). */
export function formatMove(pct: number): string {
  const r = Math.round(pct * 100) / 100;
  if (r > 0) return `▲ +${r.toFixed(2)}%`;
  if (r < 0) return `▼ −${Math.abs(r).toFixed(2)}%`;
  return "– 0.00%";
}

/** PURE: SVG polyline points for a mini chart of `values` in a w×h box. */
export function sparkPoints(values: number[], w: number, h: number, pad = 2): string {
  if (values.length < 2) return "";
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const step = w / (values.length - 1);
  return values
    .map((v, i) => {
      const x = i * step;
      const y = h - pad - ((v - min) / span) * (h - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}
