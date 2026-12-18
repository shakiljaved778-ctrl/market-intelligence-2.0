/**
 * Front page enhancement 7.1–7.2 (m3Funds): reads for the ETF desk and the
 * futures and options strip. Stored data only — daily closes, FRED series
 * stored by the macro job, and the CFTC report in KV. Never a vendor call.
 */
import { cache } from "react";
import { ETF_TABS, etfDeskSymbols } from "@/content/etf-desk";
import { readSeries } from "@/lib/economy/read";
import { closesFor } from "@/lib/market/market-board-read";
import { lastMove, summarise, type DailyClose } from "@/lib/market/market-board";
import { readCot, type StoredCot } from "@/lib/providers/cftc";
import { flag } from "@/lib/flags";

export interface FundRow {
  symbol: string;
  holds: string;
  close: number;
  /** Session of the latest close (YYYY-MM-DD). */
  date: string;
  dayPct: number | null;
  m1Pct: number | null;
  ytdPct: number | null;
  /** About 30 calendar days of closes, oldest first. */
  spark: number[];
}

export interface FundTab {
  id: string;
  label: string;
  rows: FundRow[];
}

export interface FundsDesk {
  tabs: FundTab[];
  demo: boolean;
}

/** PURE: one row from a fund's stored closes; null when fewer than two. */
export function fundRow(
  symbol: string,
  holds: string,
  closes: DailyClose[],
): FundRow | null {
  const last = closes.at(-1);
  if (!last || closes.length < 2) return null;
  const since = new Date(Date.parse(`${last.date}T00:00:00Z`) - 30 * 86_400_000)
    .toISOString()
    .slice(0, 10);
  return {
    symbol,
    holds,
    close: last.c,
    date: last.date,
    dayPct: lastMove(closes)?.changePct ?? null,
    m1Pct: summarise(closes, "1M")?.changePct ?? null,
    ytdPct: summarise(closes, "YTD")?.changePct ?? null,
    spark: closes.filter((c) => c.date >= since).map((c) => c.c),
  };
}

export const readFundsDesk = cache(async (): Promise<FundsDesk> => {
  const { map, demo } = await closesFor(etfDeskSymbols());
  const tabs = ETF_TABS.filter((t) => t.id !== "sharia" || flag("m3Sharia"))
    .map((t) => ({
      id: t.id,
      label: t.label,
      rows: t.funds
        .map((f) => fundRow(f.symbol, f.holds, map.get(f.symbol) ?? []))
        .filter((r): r is FundRow => r !== null),
    }))
    .filter((t) => t.rows.length > 0);
  return { tabs, demo };
});

export interface VolReading {
  id: string;
  label: string;
  value: number;
  date: string;
  source: string;
}

export interface Derivatives {
  vol: VolReading[];
  /** VIX against its three-month counterpart, when both share a date. */
  term: { vix: number; vix3m: number; ratio: number; date: string } | null;
  cot: StoredCot | null;
}

const VOL: { id: string; label: string }[] = [
  { id: "FRED:VIXCLS", label: "S&P 500 (VIX)" },
  { id: "FRED:VXVCLS", label: "S&P 500, three months (VIX3M)" },
  { id: "FRED:VXNCLS", label: "Nasdaq 100 (VXN)" },
  { id: "FRED:OVXCLS", label: "Oil (OVX)" },
  { id: "FRED:GVZCLS", label: "Gold (GVZ)" },
];

export const readDerivatives = cache(async (): Promise<Derivatives> => {
  const vol: VolReading[] = [];
  for (const v of VOL) {
    const s = await readSeries(v.id).catch(() => null);
    const last = s?.observations.at(-1);
    if (s && last && Number.isFinite(last.value))
      vol.push({
        id: v.id,
        label: v.label,
        value: last.value,
        date: last.date,
        source: s.source,
      });
  }
  const vix = vol.find((v) => v.id === "FRED:VIXCLS");
  const vix3m = vol.find((v) => v.id === "FRED:VXVCLS");
  const term =
    vix && vix3m && vix.date === vix3m.date && vix3m.value > 0
      ? {
          vix: vix.value,
          vix3m: vix3m.value,
          ratio: vix.value / vix3m.value,
          date: vix.date,
        }
      : null;
  const cot = await readCot().catch(() => null);
  return { vol, term, cot };
});
