/**
 * Front page enhancement 8.1 / 8.4 (m3Sharia): the Sharia block's stored
 * data — fund rows from daily closes and the SPUS against SPY comparison over
 * one year, both starting at 100. Never a vendor call.
 */
import { cache } from "react";
import { SHARIA_FUNDS, type ShariaFund } from "@/content/sharia-funds";
import { closesFor } from "@/lib/market/market-board-read";
import { sliceRange, type DailyClose } from "@/lib/market/market-board";
import { fundRow, type FundRow } from "@/lib/market/funds-read";

export interface ShariaRow extends FundRow {
  fund: ShariaFund;
}

export interface Rebased {
  symbol: string;
  points: { date: string; v: number }[];
}

export interface ShariaData {
  rows: ShariaRow[];
  /** SPUS and SPY over the same year, both from 100; null until both have it. */
  compare: { spus: Rebased; spy: Rebased; from: string; to: string } | null;
  demo: boolean;
}

/** PURE: two series over their common dates in the last year, both from 100. */
export function rebaseTogether(
  a: DailyClose[],
  b: DailyClose[],
  minPoints = 200,
): { a: { date: string; v: number }[]; b: { date: string; v: number }[] } | null {
  const ya = sliceRange(a, "1Y");
  const yb = new Map(sliceRange(b, "1Y").map((c) => [c.date, c.c]));
  const common = ya.filter((c) => yb.has(c.date));
  if (common.length < minPoints) return null;
  const a0 = common[0]!.c;
  const b0 = yb.get(common[0]!.date)!;
  return {
    a: common.map((c) => ({ date: c.date, v: (c.c / a0) * 100 })),
    b: common.map((c) => ({ date: c.date, v: (yb.get(c.date)! / b0) * 100 })),
  };
}

export const readSharia = cache(async (): Promise<ShariaData> => {
  const { map, demo } = await closesFor([...SHARIA_FUNDS.map((f) => f.symbol), "SPY"]);
  const rows = SHARIA_FUNDS.map((f) => {
    const r = fundRow(f.symbol, f.assetType, map.get(f.symbol) ?? []);
    return r ? { ...r, fund: f } : null;
  }).filter((r): r is ShariaRow => r !== null);
  const both = rebaseTogether(
    map.get("SPUS") ?? [],
    map.get("SPY") ?? [],
    demo ? 50 : 200,
  );
  const compare = both
    ? {
        spus: { symbol: "SPUS", points: both.a },
        spy: { symbol: "SPY", points: both.b },
        from: both.a[0]!.date,
        to: both.a.at(-1)!.date,
      }
    : null;
  return { rows, compare, demo };
});
