/**
 * Front page enhancement, Phase 2 (m3Charts): reads for the homepage market
 * board. Stored data only — daily closes from candles_daily and stored quotes
 * — never a vendor call on render. DEMO_MODE substitutes labelled sample
 * candles; production shows nothing where nothing is stored.
 */
import { cache } from "react";
import { INSTRUMENTS } from "@/content/instruments";
import { INDEX_FUNDS, SECTOR_FUNDS, WORLD_FUNDS, type Fund } from "@/content/funds";
import { dbDailyCloses } from "@/lib/db/queries/candles";
import { isDbConfigured } from "@/lib/db/client";
import { demo } from "@/lib/demo/fixtures";
import { isDemoMode } from "@/lib/demo/mode";
import { MIX_CONFIG } from "@/lib/news/mix";
import { readUniverse } from "@/lib/market/read";
import {
  barSet,
  breadth,
  lastMove,
  marketWrap,
  MIN_CLOSES_FOR_BOARD,
  type BarSet,
  type Breadth,
  type DailyClose,
  type MarketWrap,
} from "@/lib/market/market-board";

export interface BoardPanel extends Fund {
  closes: DailyClose[];
  /** At least MIN_CLOSES_FOR_BOARD stored closes: the line chart is drawn. */
  ready: boolean;
}

export interface MarketBoardData {
  panels: BoardPanel[];
  nyse: (Breadth & { date: string | null; total: number }) | null;
  sectors: BarSet;
  world: BarSet;
  wrap: MarketWrap | null;
  demo: boolean;
}

const HISTORY_DAYS = 400;

export async function closesFor(symbols: string[]): Promise<{
  map: Map<string, DailyClose[]>;
  demo: boolean;
}> {
  const since = new Date(Date.now() - HISTORY_DAYS * 86_400_000)
    .toISOString()
    .slice(0, 10);
  if (isDbConfigured()) {
    try {
      const map = await dbDailyCloses(symbols, since);
      if (map.size > 0) return { map, demo: false };
    } catch (err) {
      console.error("[board] daily closes unavailable:", err);
    }
  }
  if (isDemoMode()) {
    const map = new Map<string, DailyClose[]>();
    for (const s of symbols) {
      const bars = demo.candles(s, "1Y");
      if (bars.length > 1)
        map.set(
          s,
          bars.map((b) => ({ date: b.t.slice(0, 10), c: b.c })),
        );
    }
    return { map, demo: true };
  }
  return { map: new Map(), demo: false };
}

export const readMarketBoard = cache(async (): Promise<MarketBoardData> => {
  const symbols = [
    ...new Set([...INDEX_FUNDS, ...SECTOR_FUNDS, ...WORLD_FUNDS].map((f) => f.symbol)),
  ];
  const { map, demo: isDemo } = await closesFor(symbols);
  const board: Fund[] = [INDEX_FUNDS[0]!, INDEX_FUNDS[1]!, INDEX_FUNDS[2]!];
  const panels = board.map((f) => {
    const closes = map.get(f.symbol) ?? [];
    return { ...f, closes, ready: closes.length >= MIN_CLOSES_FOR_BOARD || isDemo };
  });

  // NYSE-listed shares Mizaan tracks: risers against fallers, from stored
  // quotes of the latest session only.
  let nyse: MarketBoardData["nyse"] = null;
  let movers: { symbol: string; name: string; changePct: number }[] = [];
  try {
    const universe = await readUniverse();
    const day = (iso: string) => iso.slice(0, 10);
    const dated = universe.filter((r) => r.priced.asOf);
    const latest =
      dated
        .map((r) => day(r.priced.asOf!))
        .sort()
        .at(-1) ?? null;
    const current = dated.filter((r) => latest && day(r.priced.asOf!) === latest);
    movers = current.map((r) => ({
      symbol: r.symbol,
      name: r.name,
      changePct: r.changePct,
    }));
    const nyseRows = current
      .filter((r) => r.exchange === "NYSE")
      .map((r) => ({ symbol: r.symbol, name: r.name, changePct: r.changePct }));
    if (nyseRows.length >= 5)
      nyse = { ...breadth(nyseRows), date: latest, total: nyseRows.length };
  } catch (err) {
    console.error("[board] stored quotes unavailable:", err);
  }

  const sectors = barSet(SECTOR_FUNDS, map);
  const world = barSet(WORLD_FUNDS, map);
  const wrap = marketWrap(
    INDEX_FUNDS.slice(0, 2).map((f) => ({
      symbol: f.symbol,
      label: f.label,
      move: lastMove(map.get(f.symbol) ?? []),
    })),
    sectors,
    movers,
    MIX_CONFIG.breaking.indexMovePct,
  );
  return { panels, nyse, sectors, world, wrap, demo: isDemo };
});

/** Exchange names Mizaan records for its tracked shares (for tests/reports). */
export const NYSE_LISTED = INSTRUMENTS.filter((i) => i.exchange === "NYSE").length;
