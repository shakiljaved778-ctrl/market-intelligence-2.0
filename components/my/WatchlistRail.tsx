"use client";

import Link from "next/link";
import { type ReactNode, useEffect, useState } from "react";
import { Skeleton } from "@/components/ui/States";
import { ChangePill } from "@/components/market/ChangePill";
import { flag } from "@/lib/flags";
import { stampText } from "@/lib/market/provenance";
import { loadWatchlist, WATCHLIST_API_MAX } from "@/lib/my/watchlist";
import type { WatchlistQuote } from "@/lib/my/watchlist-quotes";

interface Row {
  symbol: string;
  price: number | null;
  changePct: number | null;
  stamp: string | null;
  /** The full stamp, with the provider, for the tooltip (m3Brand). */
  title?: string | null;
}

/** One request for the whole list; stored prices only (never a vendor call). */
async function fetchRows(symbols: string[]): Promise<Row[]> {
  const empty = symbols.map((symbol) => ({
    symbol,
    price: null,
    changePct: null,
    stamp: null,
  }));
  try {
    const res = await fetch(
      `/api/market/watchlist?symbols=${encodeURIComponent(symbols.join(","))}`,
    );
    if (!res.ok) return empty;
    const { quotes } = (await res.json()) as { quotes: WatchlistQuote[] };
    return quotes.map((q) => ({
      symbol: q.symbol,
      price: q.priceUsd,
      changePct: q.changePct,
      // Front page enhancement E1 (m3Brand): time only; provider in the tooltip.
      stamp:
        q.priceUsd !== null
          ? stampText(q, false, { provider: !flag("m3Brand") })
          : null,
      title: q.priceUsd !== null ? stampText(q) : null,
    }));
  } catch {
    return empty;
  }
}

/**
 * v3 Phase 6 (`uxV3`): "Your watchlist" — the symbols this browser follows,
 * with their stored prices from Mizaan's own quote API (each with its source
 * and time). On the homepage it renders nothing until the reader has added a
 * symbol; on My Mizaan (`empty`) it explains how to add one. With `layoutV3`
 * it shows placeholder rows while the prices load (never a blank box).
 */
export function WatchlistRail({ empty }: { empty?: ReactNode } = {}) {
  const [rows, setRows] = useState<Row[]>([]);
  const [pending, setPending] = useState(0);
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const list = loadWatchlist().slice(0, WATCHLIST_API_MAX);
      setPending(list.length);
      const out = list.length > 0 ? await fetchRows(list) : [];
      if (!cancelled) {
        setRows(out);
        setPending(0);
      }
    };
    void load();
    window.addEventListener("mizaan:watchlist", load);
    return () => {
      cancelled = true;
      window.removeEventListener("mizaan:watchlist", load);
    };
  }, []);
  if (rows.length === 0 && pending > 0 && flag("layoutV3")) {
    return (
      <section aria-label="Your watchlist, loading" aria-busy className="mb-10">
        <Skeleton className="mb-3 h-5 w-40" />
        <div className="border-hairline bg-surface rounded-[8px] border px-4 py-1">
          {Array.from({ length: pending }, (_, i) => (
            <div key={i} className="flex items-center justify-between gap-3 py-3">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-4 w-32" />
            </div>
          ))}
        </div>
      </section>
    );
  }
  if (rows.length === 0) return empty ? <>{empty}</> : null;
  return (
    <section aria-labelledby="watchlist-heading" className="mb-10">
      <h2 id="watchlist-heading" className="t-h3 font-editorial text-ink mb-3">
        Your watchlist
      </h2>
      <ul className="border-hairline bg-surface rounded-[8px] border px-4">
        {rows.map((r) => (
          <li
            key={r.symbol}
            className="border-hairline flex items-center justify-between gap-3 border-b py-2.5 last:border-0"
          >
            <span className="min-w-0">
              <Link
                href={`/quote/${r.symbol}`}
                className="tnum text-ink hover:text-brand text-[13px] font-medium"
              >
                {r.symbol}
              </Link>
              <span
                className="text-ink-3 block text-[11px]"
                title={r.title ?? undefined}
              >
                {r.stamp ?? "No current price stored"}
              </span>
            </span>
            <span className="flex shrink-0 items-center gap-3">
              <span className="tnum text-ink text-[13px]">
                {r.price !== null
                  ? `$${r.price.toLocaleString("en-US", { maximumFractionDigits: 2 })}`
                  : "—"}
              </span>
              <ChangePill
                pct={r.changePct}
                className="w-[68px] justify-end text-[12px]"
              />
            </span>
          </li>
        ))}
      </ul>
      <p className="text-ink-3 mt-2 text-[11px]">
        Kept in this browser only. Prices in US dollars, as stored by Mizaan.
      </p>
    </section>
  );
}
