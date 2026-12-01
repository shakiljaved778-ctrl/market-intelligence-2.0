import { describe, expect, it } from "vitest";
import { MARKETS_NOW } from "@/content/markets-now";
import { MAX_REACTIONS, mentionedMarkets, REACTION_PATTERNS } from "./reaction";

describe("market reaction detection", () => {
  it("finds the benchmarks a markets story names", () => {
    expect(
      mentionedMarkets(
        "markets",
        "Wall Street slips as Treasury yields climb; oil steadies",
        "The S&P 500 fell while Brent held near $74.",
      ),
    ).toEqual(["SPY", "BRENT", "US10Y"]);
  });

  it("never fires outside the financial sections", () => {
    expect(mentionedMarkets("sports", "Qatar wins gold in Doha", null)).toEqual([]);
  });

  it("another country's treasury bills are not US Treasuries", () => {
    expect(
      mentionedMarkets("economy", "Treasury bills full auction result", null),
    ).not.toContain("US10Y");
  });

  it("does not read 'Goldman' as gold", () => {
    expect(mentionedMarkets("markets", "Goldman Sachs profit rises", null)).toEqual([]);
  });

  it("caps the chips", () => {
    const many = "S&P Dow Nasdaq FTSE DAX Nikkei bitcoin gold";
    expect(mentionedMarkets("markets", many, null)).toHaveLength(MAX_REACTIONS);
  });

  it("every pattern points at a Markets Now row", () => {
    const keys = new Set(MARKETS_NOW.flatMap((t) => t.items.map((i) => i.key)));
    for (const r of REACTION_PATTERNS) expect(keys.has(r.key), r.key).toBe(true);
  });
});
