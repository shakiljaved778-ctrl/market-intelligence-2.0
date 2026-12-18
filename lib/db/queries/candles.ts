import { and, gte, inArray, sql } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { candlesDaily, instruments } from "@/lib/db/schema";
import type { Candle } from "@/lib/providers/types";

/**
 * Persist daily candles to candles_daily (§6 EOD backfill). Intraday bars stay
 * in the cache and expire by TTL; only daily bars are stored. No-op with no DB.
 */
export async function persistDailyCandles(
  symbol: string,
  candles: Candle[],
  provider: string | null = null,
): Promise<number> {
  const db = getDb();
  if (!db || candles.length === 0) return 0;
  const sym = symbol.toUpperCase();

  await db
    .insert(instruments)
    .values({ symbol: sym, name: sym, assetClass: "equity" })
    .onConflictDoNothing();

  const rows = candles.map((c) => ({
    symbol: sym,
    date: c.t.slice(0, 10),
    o: c.o,
    h: c.h,
    l: c.l,
    c: c.c,
    v: c.v,
    adjClose: c.c,
    provider,
  }));

  // A bar for the current day can be revised until the close, so the latest
  // provider value replaces what was stored for that date.
  await db
    .insert(candlesDaily)
    .values(rows)
    .onConflictDoUpdate({
      target: [candlesDaily.symbol, candlesDaily.date],
      set: {
        o: sql`excluded.o`,
        h: sql`excluded.h`,
        l: sql`excluded.l`,
        c: sql`excluded.c`,
        v: sql`excluded.v`,
        adjClose: sql`excluded.adj_close`,
        provider: sql`excluded.provider`,
      },
    });
  return rows.length;
}

/** The first and latest stored daily bar per symbol (YYYY-MM-DD), for incremental backfill. */
export async function candleDateSpans(
  symbols: string[],
): Promise<Map<string, { first: string; last: string }>> {
  const out = new Map<string, { first: string; last: string }>();
  const db = getDb();
  if (!db || symbols.length === 0) return out;
  const rows = await db
    .select({
      symbol: candlesDaily.symbol,
      first: sql<string>`min(${candlesDaily.date})`,
      last: sql<string>`max(${candlesDaily.date})`,
    })
    .from(candlesDaily)
    .where(
      inArray(
        candlesDaily.symbol,
        symbols.map((s) => s.toUpperCase()),
      ),
    )
    .groupBy(candlesDaily.symbol);
  for (const r of rows) {
    if (r.first && r.last) {
      out.set(r.symbol, {
        first: String(r.first).slice(0, 10),
        last: String(r.last).slice(0, 10),
      });
    }
  }
  return out;
}

/**
 * Mizaan 2.0 (§8.6): each symbol's lowest low and highest high over the last
 * `days` of stored daily bars — one query for the whole screener page.
 */
export async function candleRanges(
  symbols: string[],
  days = 365,
): Promise<Map<string, { low: number; high: number }>> {
  const out = new Map<string, { low: number; high: number }>();
  const db = getDb();
  if (!db || symbols.length === 0) return out;
  const since = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
  const rows = await db
    .select({
      symbol: candlesDaily.symbol,
      low: sql<number>`min(${candlesDaily.l})`,
      high: sql<number>`max(${candlesDaily.h})`,
    })
    .from(candlesDaily)
    .where(
      and(
        inArray(
          candlesDaily.symbol,
          symbols.map((s) => s.toUpperCase()),
        ),
        gte(candlesDaily.date, since),
      ),
    )
    .groupBy(candlesDaily.symbol);
  for (const r of rows) {
    const low = Number(r.low);
    const high = Number(r.high);
    if (Number.isFinite(low) && Number.isFinite(high)) out.set(r.symbol, { low, high });
  }
  return out;
}

/**
 * Front page enhancement (m3Charts): stored daily closes per symbol since a
 * date, oldest first — one query for the whole homepage market board.
 */
export async function dbDailyCloses(
  symbols: string[],
  sinceDay: string,
): Promise<Map<string, { date: string; c: number }[]>> {
  const out = new Map<string, { date: string; c: number }[]>();
  const db = getDb();
  if (!db || symbols.length === 0) return out;
  const rows = await db
    .select({ symbol: candlesDaily.symbol, date: candlesDaily.date, c: candlesDaily.c })
    .from(candlesDaily)
    .where(
      and(
        inArray(
          candlesDaily.symbol,
          symbols.map((s) => s.toUpperCase()),
        ),
        gte(candlesDaily.date, sinceDay),
      ),
    )
    .orderBy(candlesDaily.symbol, candlesDaily.date);
  for (const r of rows) {
    const c = Number(r.c);
    if (!Number.isFinite(c)) continue;
    const list = out.get(r.symbol) ?? [];
    list.push({ date: String(r.date).slice(0, 10), c });
    out.set(r.symbol, list);
  }
  return out;
}
