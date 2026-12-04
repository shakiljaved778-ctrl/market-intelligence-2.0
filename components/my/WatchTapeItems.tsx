"use client";

import { useEffect, useState } from "react";
import { ChangePill } from "@/components/market/ChangePill";
import type { DisplayCurrency } from "@/lib/currency/peg";
import { formatMoney } from "@/lib/format/currency";
import { compactStamp, stampText } from "@/lib/market/provenance";
import { loadWatchlist, WATCHLIST_API_MAX } from "@/lib/my/watchlist";
import type { WatchlistQuote } from "@/lib/my/watchlist-quotes";

/**
 * One request per page for both copies of the tape track (the marquee draws
 * its items twice). Reset when the watchlist changes.
 */
let shared: { key: string; promise: Promise<WatchlistQuote[]> } | null = null;

function quotesFor(symbols: string[]): Promise<WatchlistQuote[]> {
  const key = symbols.join(",");
  if (shared?.key === key) return shared.promise;
  const promise = fetch(`/api/market/watchlist?symbols=${encodeURIComponent(key)}`)
    .then((r) => (r.ok ? r.json() : { quotes: [] }))
    .then((j: { quotes?: WatchlistQuote[] }) => j.quotes ?? [])
    .catch(() => []);
  shared = { key, promise };
  return promise;
}

/**
 * v3 Phase 6 B2 (`homeV3`, brief §11.2 "customisable from the watchlist"):
 * the reader's watched symbols at the front of the markets bar, with their
 * stored prices (Mizaan's own read-only API; never a vendor call), in the
 * reader's display currency like the rest of the tape. Symbols
 * with no stored price are left out rather than shown without a number.
 * Nothing renders until there is something real to show.
 */
export function WatchTapeItems({ currency }: { currency: DisplayCurrency }) {
  const [quotes, setQuotes] = useState<WatchlistQuote[]>([]);
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const list = loadWatchlist().slice(0, WATCHLIST_API_MAX);
      const out = list.length > 0 ? await quotesFor(list) : [];
      if (!cancelled) setQuotes(out.filter((q) => q.priceUsd !== null));
    };
    void load();
    window.addEventListener("mizaan:watchlist", load);
    return () => {
      cancelled = true;
      window.removeEventListener("mizaan:watchlist", load);
    };
  }, []);
  if (quotes.length === 0) return null;
  return (
    <>
      {quotes.map((q) => (
        <span
          key={q.symbol}
          className="border-hairline flex shrink-0 items-center gap-2.5 border-r px-4 py-2"
          title={stampText(q) ?? undefined}
        >
          <span className="text-ink-2 text-[11px] font-medium">
            <span aria-hidden>☆ </span>
            <span className="sr-only">Watching </span>
            {q.symbol}
          </span>
          <span className="tnum text-ink text-[12px]">
            {formatMoney(q.priceUsd ?? 0, currency)}
          </span>
          <ChangePill pct={q.changePct} className="text-[11px]" />
          <span className="text-ink-3 text-[10px]">{compactStamp(q)}</span>
        </span>
      ))}
    </>
  );
}
