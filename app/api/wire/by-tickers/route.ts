import { NextResponse } from "next/server";
import { flag } from "@/lib/flags";
import { parseSymbols, WATCHLIST_API_MAX } from "@/lib/my/watchlist-quotes";
import { storiesForWatchlist } from "@/lib/my/watchlist-news";
import { readWire } from "@/lib/news/read";

/**
 * GET /api/wire/by-tickers?symbols=AAPL,MSFT
 *
 * v3 Phase 6 B1 (`layoutV3`): ranked stories that name a reader's watchlist
 * symbols, for "Your watchlist in the news". Reads the stored, cached wire
 * (`readWire`, which already applies the editorial exclusions and the
 * English-only rule); no vendor call. Rate-limited by `middleware.ts`.
 * 404 while the flag is off.
 */
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!flag("layoutV3")) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
  const symbols = parseSymbols(new URL(request.url).searchParams.get("symbols"));
  if (!symbols) {
    return NextResponse.json(
      { error: `symbols: 1 to ${WATCHLIST_API_MAX} ticker symbols, comma-separated` },
      { status: 400 },
    );
  }
  const stories = storiesForWatchlist(await readWire(), symbols);
  return NextResponse.json(
    { stories },
    { headers: { "Cache-Control": "public, max-age=120, stale-while-revalidate=300" } },
  );
}
