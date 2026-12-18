import type { Candle, Range } from "@/lib/providers/types";

/**
 * Mizaan 2.0 (master prompt §6.6): a chart offers a range only when stored
 * bars cover it. PURE.
 *
 * - 1D / 5D need at least two stored intraday bars.
 * - A daily range needs two bars inside it and history reaching back over
 *   at least COVERAGE of its span (so "5Y" is not offered for a stock with a
 *   month of history, which would draw the same line as "1M").
 */
export const ALL_RANGES: readonly Range[] = ["1D", "5D", "1M", "6M", "YTD", "1Y", "5Y"];
export const COVERAGE = 0.8;

const DAY = 86_400_000;

function spanStart(range: Range, now: Date): number {
  switch (range) {
    case "1M":
      return now.getTime() - 30 * DAY;
    case "6M":
      return now.getTime() - 182 * DAY;
    case "YTD":
      return Date.UTC(now.getUTCFullYear(), 0, 1);
    case "1Y":
      return now.getTime() - 365 * DAY;
    case "5Y":
      return now.getTime() - 5 * 365 * DAY;
    default:
      return now.getTime();
  }
}

export function availableRanges(
  daily: readonly Candle[],
  intraday: { "1D": number; "5D": number },
  now: Date = new Date(),
): Range[] {
  const times = daily.map((c) => Date.parse(c.t)).filter(Number.isFinite);
  const first = times.length > 0 ? Math.min(...times) : NaN;
  return ALL_RANGES.filter((r) => {
    if (r === "1D" || r === "5D") return intraday[r] >= 2;
    const start = spanStart(r, now);
    const inside = times.filter((t) => t >= start).length;
    if (inside < 2) return false;
    const span = now.getTime() - start;
    return now.getTime() - first >= span * COVERAGE;
  });
}
