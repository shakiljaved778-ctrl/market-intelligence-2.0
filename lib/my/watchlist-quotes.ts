import { z } from "zod";
import type { Priced } from "@/lib/market/service";
import type { Quote } from "@/lib/providers/types";
import { WATCHLIST_API_MAX } from "@/lib/my/watchlist";

/**
 * v3 Phase 6 (`uxV3`): the PURE parts of `/api/market/watchlist` — parsing the
 * symbol list and shaping stored quotes for the browser watchlist. The route
 * reads prices only through `lib/market/service.getQuotes` (stored values,
 * never a vendor call).
 */
export { WATCHLIST_API_MAX };

const SymbolsParam = z
  .string()
  .max(200)
  .transform((s) =>
    s
      .split(",")
      .map((x) => x.trim().toUpperCase())
      .filter(Boolean),
  )
  .pipe(
    z
      .array(z.string().regex(/^[A-Z0-9.-]{1,12}$/))
      .min(1)
      .max(WATCHLIST_API_MAX),
  );

/** PURE: the requested symbols, upper case and each once — or null if invalid. */
export function parseSymbols(param: string | null): string[] | null {
  const parsed = SymbolsParam.safeParse(param ?? "");
  return parsed.success ? [...new Set(parsed.data)] : null;
}

export interface WatchlistQuote {
  symbol: string;
  status: "ok" | "eod" | "unavailable";
  priceUsd: number | null;
  changePct: number | null;
  source: string | null;
  asOf: string | null;
  delayMinutes: number | null;
  demo: boolean;
}

/** PURE: one row per requested symbol; nothing stored → `unavailable`, no number. */
export function toWatchlistQuotes(
  symbols: string[],
  found: Map<string, Priced<Quote>>,
): WatchlistQuote[] {
  return symbols.map((symbol) => {
    const p = found.get(symbol);
    if (!p || !p.value || p.status === "unavailable") {
      return {
        symbol,
        status: "unavailable",
        priceUsd: null,
        changePct: null,
        source: null,
        asOf: null,
        delayMinutes: null,
        demo: false,
      };
    }
    return {
      symbol,
      status: p.status,
      priceUsd: p.value.priceUsd,
      changePct: p.value.changePct,
      source: p.source,
      asOf: p.asOf,
      delayMinutes: p.delayMinutes,
      demo: p.demo,
    };
  });
}
