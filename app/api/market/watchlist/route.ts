import { NextResponse } from "next/server";
import { flag } from "@/lib/flags";
import { getQuotes } from "@/lib/market/service";
import {
  parseSymbols,
  toWatchlistQuotes,
  WATCHLIST_API_MAX,
} from "@/lib/my/watchlist-quotes";

/**
 * GET /api/market/watchlist?symbols=AAPL,MSFT
 *
 * v3 Phase 6 (`uxV3`): the stored prices behind a reader's browser watchlist.
 * Reads ONLY what the scheduled jobs stored, so a page visit never triggers a
 * vendor call (CLAUDE.md §2). Every row carries its source, time and delay; a
 * symbol with nothing stored comes back `unavailable`. Rate-limited by
 * `middleware.ts`. 404 while the flag is off.
 */
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!flag("uxV3")) return NextResponse.json({ error: "not found" }, { status: 404 });
  const symbols = parseSymbols(new URL(request.url).searchParams.get("symbols"));
  if (!symbols) {
    return NextResponse.json(
      { error: `symbols: 1 to ${WATCHLIST_API_MAX} ticker symbols, comma-separated` },
      { status: 400 },
    );
  }
  const quotes = toWatchlistQuotes(symbols, await getQuotes(symbols));
  return NextResponse.json(
    { quotes },
    { headers: { "Cache-Control": "public, max-age=30, stale-while-revalidate=120" } },
  );
}
