/**
 * Front page enhancement, Phase 2 (m3Charts): the homepage market board, the
 * sector and world bars and the Market wrap card, computed from STORED daily
 * closes and stored quotes only. PURE — no I/O.
 *
 * A fund's price is the fund's price, not the index level: every panel names
 * the fund ("via SPY"). Returns are price returns (dividends excluded).
 */

export interface DailyClose {
  /** YYYY-MM-DD, the session the close belongs to. */
  date: string;
  c: number;
}

export type BoardRange = "1M" | "6M" | "YTD" | "1Y";
export const BOARD_RANGES: readonly BoardRange[] = ["1M", "6M", "YTD", "1Y"];
export const DEFAULT_RANGE: BoardRange = "6M";
/** A fund needs this many stored closes before its line chart is drawn. */
export const MIN_CLOSES_FOR_BOARD = 250;

export interface SessionMove {
  date: string;
  close: number;
  prevClose: number;
  changePct: number;
}

/** The latest session's move: last close against the one before it. */
export function lastMove(closes: readonly DailyClose[]): SessionMove | null {
  if (closes.length < 2) return null;
  const a = closes[closes.length - 2]!;
  const b = closes[closes.length - 1]!;
  if (!(a.c > 0) || !Number.isFinite(b.c)) return null;
  return {
    date: b.date,
    close: b.c,
    prevClose: a.c,
    changePct: ((b.c - a.c) / a.c) * 100,
  };
}

function minusMonths(day: string, months: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - months);
  return d.toISOString().slice(0, 10);
}

/** The closes inside a range, ending at the latest stored close. */
export function sliceRange(
  closes: readonly DailyClose[],
  range: BoardRange,
): DailyClose[] {
  const last = closes[closes.length - 1];
  if (!last) return [];
  const from =
    range === "1M"
      ? minusMonths(last.date, 1)
      : range === "6M"
        ? minusMonths(last.date, 6)
        : range === "1Y"
          ? minusMonths(last.date, 12)
          : `${last.date.slice(0, 4)}-01-01`;
  // YTD keeps the last close of the previous year as its base.
  const inside = closes.filter((c) => c.date >= from);
  if (range === "YTD") {
    const before = closes.filter((c) => c.date < from).at(-1);
    return before ? [before, ...inside] : inside;
  }
  return inside;
}

export interface RangeSummary {
  range: BoardRange;
  points: DailyClose[];
  first: DailyClose;
  last: DailyClose;
  changePct: number;
  min: number;
  max: number;
}

export function summarise(
  closes: readonly DailyClose[],
  range: BoardRange,
): RangeSummary | null {
  const points = sliceRange(closes, range);
  if (points.length < 2) return null;
  const first = points[0]!;
  const last = points[points.length - 1]!;
  let min = Infinity;
  let max = -Infinity;
  for (const p of points) {
    if (p.c < min) min = p.c;
    if (p.c > max) max = p.c;
  }
  return {
    range,
    points,
    first,
    last,
    changePct: ((last.c - first.c) / first.c) * 100,
    min,
    max,
  };
}

export interface BarItem {
  symbol: string;
  label: string;
  changePct: number;
  date: string;
}

export interface BarSet {
  items: BarItem[];
  /** The session most items belong to. */
  date: string | null;
  /** Items from another session (their own date is shown beside them). */
  older: Set<string>;
}

/**
 * Bars for a set of funds, best to worst. Only funds whose latest close is
 * within `maxAgeDays` of the newest close in the set are shown, so a fund
 * that stopped updating never sits next to today's moves unlabelled.
 */
export function barSet(
  funds: readonly { symbol: string; label: string }[],
  closes: ReadonlyMap<string, readonly DailyClose[]>,
  maxAgeDays = 4,
): BarSet {
  const raw: BarItem[] = [];
  for (const f of funds) {
    const m = lastMove(closes.get(f.symbol) ?? []);
    if (m)
      raw.push({
        symbol: f.symbol,
        label: f.label,
        changePct: m.changePct,
        date: m.date,
      });
  }
  if (raw.length === 0) return { items: [], date: null, older: new Set() };
  const newest = raw
    .map((r) => r.date)
    .sort()
    .at(-1)!;
  const floor = new Date(Date.parse(`${newest}T00:00:00Z`) - maxAgeDays * 86_400_000)
    .toISOString()
    .slice(0, 10);
  const items = raw
    .filter((r) => r.date >= floor)
    .sort((a, b) => b.changePct - a.changePct);
  const counts = new Map<string, number>();
  for (const i of items) counts.set(i.date, (counts.get(i.date) ?? 0) + 1);
  const date = [...counts.entries()].sort(
    (a, b) => b[1] - a[1] || b[0].localeCompare(a[0]),
  )[0]![0];
  return {
    items,
    date,
    older: new Set(items.filter((i) => i.date !== date).map((i) => i.symbol)),
  };
}

export interface BreadthRow {
  symbol: string;
  name: string;
  changePct: number;
}

export interface Breadth {
  risers: number;
  fallers: number;
  unchanged: number;
  top: BreadthRow[];
  bottom: BreadthRow[];
}

/** Risers against fallers among the NYSE-listed shares Mizaan tracks. */
export function breadth(rows: readonly BreadthRow[], n = 5): Breadth {
  const valid = rows.filter((r) => Number.isFinite(r.changePct));
  const sorted = [...valid].sort((a, b) => b.changePct - a.changePct);
  return {
    risers: valid.filter((r) => r.changePct > 0).length,
    fallers: valid.filter((r) => r.changePct < 0).length,
    unchanged: valid.filter((r) => r.changePct === 0).length,
    top: sorted.filter((r) => r.changePct > 0).slice(0, n),
    bottom: sorted
      .filter((r) => r.changePct < 0)
      .slice(-n)
      .reverse(),
  };
}

export interface MarketWrap {
  date: string;
  indices: { symbol: string; label: string; changePct: number }[];
  strongest: BarItem | null;
  weakest: BarItem | null;
  movers: BreadthRow[];
}

/**
 * A big market day: SPY or QQQ moved at least `thresholdPct` in its latest
 * session. Null otherwise — the card then does not appear.
 */
export function marketWrap(
  indices: readonly { symbol: string; label: string; move: SessionMove | null }[],
  sectors: BarSet,
  movers: readonly BreadthRow[],
  thresholdPct: number,
): MarketWrap | null {
  const moved = indices.filter(
    (i): i is { symbol: string; label: string; move: SessionMove } => i.move !== null,
  );
  const big = moved.filter(
    (i) =>
      (i.symbol === "SPY" || i.symbol === "QQQ") &&
      Math.abs(i.move.changePct) >= thresholdPct,
  );
  if (big.length === 0) return null;
  const date = big[0]!.move.date;
  const sameDay = sectors.items.filter((s) => s.date === date);
  return {
    date,
    indices: moved
      .filter((i) => i.move.date === date)
      .map((i) => ({ symbol: i.symbol, label: i.label, changePct: i.move.changePct })),
    strongest: sameDay[0] ?? null,
    weakest: sameDay.length > 1 ? sameDay[sameDay.length - 1]! : null,
    movers: [...movers]
      .filter((m) => Number.isFinite(m.changePct))
      .sort((a, b) => Math.abs(b.changePct) - Math.abs(a.changePct))
      .slice(0, 5),
  };
}

/** "17 Dec 2026" for a session date. */
export function sessionLabel(day: string): string {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** "+3.29%" / "−1.20%" — the sign always shown (with ▲/▼ beside it in UI). */
export function signedPct(v: number, digits = 2): string {
  const s = Math.abs(v).toFixed(digits);
  return v > 0 ? `+${s}%` : v < 0 ? `−${s}%` : `${s}%`;
}
