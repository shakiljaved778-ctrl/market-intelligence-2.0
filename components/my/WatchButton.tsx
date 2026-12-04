"use client";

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
      onClick={() => saveWatchlist(toggled(loadWatchlist(), symbol))}
      className="btn btn-ghost min-h-[36px] text-[12px]"
    >
      <span aria-hidden>{on ? "★" : "☆"}</span> {on ? "Watching" : "Watch"}
    </button>
  );
}
