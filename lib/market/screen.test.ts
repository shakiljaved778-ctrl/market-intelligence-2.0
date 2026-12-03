import { describe, expect, it } from "vitest";
import { parseScreen, passesScreen, regionOf } from "./screen";
import type { MarketRow } from "./read";

const row = (over: Partial<MarketRow>): MarketRow =>
  ({
    symbol: "AAA",
    sector: "Technology",
    country: "US",
    marketCapUsd: 5e11,
    ...over,
  }) as MarketRow;

describe("screener filters (v3 Phase 2)", () => {
  const none = parseScreen(() => "");
  it("parses only the allowed values", () => {
    const f = parseScreen(
      (k) => ({ minCap: "1e10", maxPe: "15", minYield: "7", region: "gcc" })[k] ?? "",
    );
    expect(f).toMatchObject({ minCap: 1e10, maxPe: 15, minYield: 0, region: "gcc" });
  });

  it("a missing stored value never passes a filter that needs it", () => {
    const v = new Map();
    expect(passesScreen(row({}), { ...none, maxPe: 20 }, v)).toBe(false);
    expect(passesScreen(row({ marketCapUsd: null }), { ...none, minCap: 1e9 }, v)).toBe(
      false,
    );
  });

  it("P/E and yield read stored fundamentals; yields are fractions", () => {
    const v = new Map([["AAA", { peRatio: 12, dividendYield: 0.031 }]]);
    expect(passesScreen(row({}), { ...none, maxPe: 15, minYield: 3 }, v)).toBe(true);
    expect(passesScreen(row({}), { ...none, maxPe: 10 }, v)).toBe(false);
    expect(passesScreen(row({}), { ...none, minYield: 4 }, v)).toBe(false);
  });

  it("a loss-maker (negative P/E) is not 'cheap'", () => {
    const v = new Map([["AAA", { peRatio: -5, dividendYield: null }]]);
    expect(passesScreen(row({}), { ...none, maxPe: 30 }, v)).toBe(false);
  });

  it("regions: US, GCC, other", () => {
    expect(regionOf("US")).toBe("us");
    expect(regionOf("QA")).toBe("gcc");
    expect(regionOf("GB")).toBe("other");
  });
});
