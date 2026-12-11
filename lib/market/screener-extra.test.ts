import { describe, expect, it } from "vitest";
import { position52w, screenerCsv } from "./screener-extra";
import { firstParagraph } from "@/lib/briefing-body";
import type { MarketRow } from "./read";

describe("screener additions (m2 §8.6)", () => {
  it("52-week position: 0 at the low, 100 at the high, null without a range", () => {
    expect(position52w(100, { low: 100, high: 200 })).toBe(0);
    expect(position52w(150, { low: 100, high: 200 })).toBe(50);
    expect(position52w(250, { low: 100, high: 200 })).toBe(100);
    expect(position52w(150, undefined)).toBeNull();
    expect(position52w(150, { low: 100, high: 100 })).toBeNull();
  });

  it("CSV: header, quoted commas, each price with its source and time", () => {
    const row = {
      symbol: "JPM",
      name: "JPMorgan Chase & Co., Inc.",
      exchange: "NYSE",
      sector: "Financials",
      priceUsd: 250.5,
      changePct: -1.234,
      marketCapUsd: 7e11,
      priced: { source: "finnhub", asOf: "2026-12-10T21:00:00Z" },
    } as unknown as MarketRow;
    const csv = screenerCsv([row], new Map([["JPM", 42.25]]));
    const [head, line] = csv.trim().split("\n");
    expect(head).toBe(
      "symbol,name,exchange,sector,price_usd,change_pct,market_cap_usd,position_52w_pct,source,as_of",
    );
    expect(line).toBe(
      'JPM,"JPMorgan Chase & Co., Inc.",NYSE,Financials,250.5,-1.23,700000000000,42.3,finnhub,2026-12-10T21:00:00Z',
    );
  });
});

describe("briefing body (m2 §8.7)", () => {
  it("takes the first prose paragraph, skipping headings and lists", () => {
    expect(firstParagraph("## What happened\n\nOil rose 2% on Tuesday.\n\nMore.")).toBe(
      "Oil rose 2% on Tuesday.",
    );
    expect(firstParagraph("- a\n- b")).toBeNull();
  });
});
