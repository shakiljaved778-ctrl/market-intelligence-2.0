import { describe, expect, it } from "vitest";
import type { Priced } from "@/lib/market/service";
import type { Quote } from "@/lib/providers/types";
import { parseSymbols, toWatchlistQuotes, WATCHLIST_API_MAX } from "./watchlist-quotes";

describe("watchlist quotes (v3 Phase 6)", () => {
  it("parses a comma list: upper case, each once, valid symbols, capped", () => {
    expect(parseSymbols("aapl, MSFT,aapl,BRK.B")).toEqual(["AAPL", "MSFT", "BRK.B"]);
    expect(parseSymbols("")).toBeNull();
    expect(parseSymbols(null)).toBeNull();
    expect(parseSymbols("AAPL,<script>")).toBeNull();
    const many = Array.from({ length: WATCHLIST_API_MAX + 1 }, (_, i) => `S${i}`);
    expect(parseSymbols(many.join(","))).toBeNull();
  });

  it("keeps provenance and never invents a number for a missing symbol", () => {
    const q = { priceUsd: 190.5, changePct: 0.56 } as Quote;
    const found = new Map<string, Priced<Quote>>([
      [
        "AAPL",
        {
          status: "ok",
          value: q,
          source: "finnhub",
          asOf: "2026-12-04T15:00:00Z",
          delayMinutes: 15,
          demo: false,
        },
      ],
    ]);
    const rows = toWatchlistQuotes(["AAPL", "MSFT"], found);
    expect(rows[0]).toMatchObject({
      symbol: "AAPL",
      priceUsd: 190.5,
      changePct: 0.56,
      source: "finnhub",
      delayMinutes: 15,
    });
    expect(rows[1]).toEqual({
      symbol: "MSFT",
      status: "unavailable",
      priceUsd: null,
      changePct: null,
      source: null,
      asOf: null,
      delayMinutes: null,
      demo: false,
    });
  });
});
