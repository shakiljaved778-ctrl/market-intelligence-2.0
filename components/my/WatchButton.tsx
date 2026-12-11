"use client";
import { track } from "@/lib/analytics/events";

import { useEffect, useState } from "react";
import { loadWatchlist, saveWatchlist, toggled } from "@/lib/my/watchlist";

/** v3 Phase 6 (`uxV3`): add or remove a symbol from this browser's watchlist. */
export function WatchButton({ symbol }: { symbol: string }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const sync = () => setOn(loadWatchlist().includes(symbol.toUpperCase()));
    sync();
    window.addEventListener("mizaan:watchlist", sync);
    return () => window.removeEventListener("mizaan:watchlist", sync);
  }, [symbol]);
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => {
        const next = toggled(loadWatchlist(), symbol);
        saveWatchlist(next);
        if (next.includes(symbol.toUpperCase())) track("watchlist_add", { symbol });
      }}
      className="btn btn-ghost min-h-[36px] text-[12px]"
    >
      <span aria-hidden>{on ? "★" : "☆"}</span> {on ? "Watching" : "Watch"}
    </button>
  );
}
