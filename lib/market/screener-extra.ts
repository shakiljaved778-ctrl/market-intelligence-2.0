import type { MarketRow } from "@/lib/market/read";

/**
 * Mizaan 2.0 (§8.6) screener additions. PURE.
 */

/** Where the price sits in its 52-week range, 0 (low) to 100 (high); null without a range. */
export function position52w(
  price: number,
  range: { low: number; high: number } | undefined,
): number | null {
  if (!range || !Number.isFinite(price)) return null;
  const span = range.high - range.low;
  if (!(span > 0)) return null;
  return Math.max(0, Math.min(100, ((price - range.low) / span) * 100));
}

const csvCell = (v: string | number | null | undefined) => {
  if (v === null || v === undefined) return "";
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/**
 * CSV of the screened rows: prices in USD as stored, with each price's source
 * and time (the stamp a reader sees on the page). One header row.
 */
export function screenerCsv(
  rows: readonly MarketRow[],
  pos52: ReadonlyMap<string, number | null>,
): string {
  const head = [
    "symbol",
    "name",
    "exchange",
    "sector",
    "price_usd",
    "change_pct",
    "market_cap_usd",
    "position_52w_pct",
    "source",
    "as_of",
  ];
  const lines = rows.map((r) =>
    [
      r.symbol,
      r.name,
      r.exchange,
      r.sector,
      r.priceUsd,
      Number.isFinite(r.changePct) ? r.changePct.toFixed(2) : null,
      r.marketCapUsd,
      pos52.get(r.symbol)?.toFixed(1) ?? null,
      r.priced.source,
      r.priced.asOf,
    ]
      .map(csvCell)
      .join(","),
  );
  return [head.join(","), ...lines].join("\n") + "\n";
}
