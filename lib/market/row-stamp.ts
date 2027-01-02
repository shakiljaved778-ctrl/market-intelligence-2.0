import type { StampInput } from "@/lib/market/provenance";
import type { M2Quote } from "@/lib/market/quote-shape";

/**
 * One time line for a row of prices (front page enhancement E1, m3Brand).
 * With the provider names gone from the homepage ticker, the time stays
 * honest at row level: when every value is from the same session the row
 * prints one line ("Close, 17 Dec"); a value from another day prints its own
 * date beside it ("15 Dec"). PURE.
 */
export type RowState = "live" | "delayed" | "close" | "fixing";

export interface RowItem {
  key: string;
  /** ISO timestamp or YYYY-MM-DD; null = nothing to date (a peg). */
  asOf: string | null;
  state: RowState | null;
  /** IANA zone the session is dated in (the exchange's for a close). */
  tz?: string | null;
  /** Sample data (DEMO_MODE only): the row says so instead of a date. */
  demo?: boolean;
}

export interface RowStamp {
  /** "Close, 17 Dec" — null when nothing in the row carries a date. */
  row: string | null;
  /** Item key → its own date, for values from a different day than the row. */
  notes: Map<string, string>;
}

const STATE_WORD: Record<RowState, string> = {
  live: "Live",
  delayed: "Delayed",
  close: "Close",
  fixing: "Fixing",
};

const DAY_FMT = new Map<string, Intl.DateTimeFormat>();
function dayFormat(tz: string): Intl.DateTimeFormat {
  let f = DAY_FMT.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat("en-CA", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    DAY_FMT.set(tz, f);
  }
  return f;
}

const SHORT = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

/** PURE: the session day (YYYY-MM-DD) a value belongs to. */
export function sessionDay(item: RowItem): string | null {
  if (!item.asOf || !item.state) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(item.asOf)) return item.asOf;
  const d = new Date(item.asOf);
  if (!Number.isFinite(d.getTime())) return null;
  // A close is dated in its own market; an intraday value in Doha time.
  const tz =
    item.state === "live" || item.state === "delayed"
      ? "Asia/Qatar"
      : (item.tz ?? "UTC");
  return dayFormat(tz).format(d);
}

/** PURE: "2026-12-17" → "17 Dec". */
export function shortDay(day: string): string {
  return SHORT.format(new Date(`${day}T12:00:00Z`));
}

function mode<T>(values: T[], tieBreak: (a: T, b: T) => number): T | undefined {
  const counts = new Map<T, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  return [...counts.entries()].sort(
    (a, b) => b[1] - a[1] || tieBreak(a[0], b[0]),
  )[0]?.[0];
}

/** PURE: the row line and the per-item notes for one row of prices. */
export const DEMO_ROW = "Demo data — not market data";

export function rowStamp(
  items: readonly RowItem[],
  opts: {
    /**
     * Upgrade brief A5: the local date of the market's last close when it is
     * closed now (holiday, weekend, overnight). A row whose values read
     * "live" then says "Closed, <that date>" instead of "Live, 1 Jan".
     */
    closedSince?: string | null;
  } = {},
): RowStamp {
  // Sample values never get a session date (DEMO_MODE only).
  if (items.some((i) => i.demo)) return { row: DEMO_ROW, notes: new Map() };
  const dated = items
    .map((item) => ({ item, day: sessionDay(item) }))
    .filter((x): x is { item: RowItem; day: string } => x.day !== null);
  const notes = new Map<string, string>();
  if (dated.length === 0) return { row: null, notes };
  // The day most values share; on a tie, the latest.
  const rowDay = mode(
    dated.map((x) => x.day),
    (a, b) => b.localeCompare(a),
  ) as string;
  const states = dated
    .filter((x) => x.day === rowDay)
    .map((x) => x.item.state as RowState);
  const order: RowState[] = ["close", "delayed", "live", "fixing"];
  const rowState = mode(
    states,
    (a, b) => order.indexOf(a) - order.indexOf(b),
  ) as RowState;
  for (const { item, day } of dated)
    if (day !== rowDay) notes.set(item.key, shortDay(day));
  if (opts.closedSince && (rowState === "live" || rowState === "delayed"))
    return { row: `Closed, ${shortDay(opts.closedSince)}`, notes };
  return { row: `${STATE_WORD[rowState]}, ${shortDay(rowDay)}`, notes };
}

/** PURE: a strip value (Mizaan 2.0 quote shape) as a row item. */
export function rowItemOfQuote(key: string, q: M2Quote): RowItem {
  const state: RowState | null =
    q.value === null || !q.state || q.state === "peg"
      ? null
      : q.state === "live"
        ? "live"
        : q.state === "delayed"
          ? "delayed"
          : q.state === "fixing"
            ? "fixing"
            : "close";
  return { key, asOf: q.asOfUtc, state, tz: q.exchangeTz, demo: q.demo };
}

/** PURE: a stored value's stamp as a row item. */
export function rowItemOfStamp(key: string, s: StampInput | null | undefined): RowItem {
  if (s?.demo) return { key, asOf: null, state: null, demo: true };
  if (!s || !s.source || !s.asOf) return { key, asOf: null, state: null };
  // A peg has no session: it is not dated with the row.
  if (s.cadence && /peg/i.test(s.cadence)) return { key, asOf: null, state: null };
  const delay = s.delayMinutes ?? 0;
  let state: RowState;
  if (s.cadence && /fixing/i.test(s.cadence)) state = "fixing";
  else if (s.status === "eod" || delay >= 1440 || /^\d{4}-\d{2}-\d{2}$/.test(s.asOf))
    state = "close";
  else state = delay > 0 ? "delayed" : "live";
  return { key, asOf: s.asOf, state, tz: s.exchangeTz ?? null };
}
