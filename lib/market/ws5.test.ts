import { describe, expect, it } from "vitest";
import { peersFor } from "./peers";
import { whatMoved } from "./what-moved";

const eq = (symbol: string, sector: string, cap: number | null) => ({
  symbol,
  name: symbol,
  sector,
  assetClass: "equity",
  marketCapUsd: cap,
  changePct: 0,
  priceUsd: 1,
});

describe("peers (m2 §8.1)", () => {
  const u = [
    eq("AAPL", "Technology", 3e12),
    eq("MSFT", "Technology", 3.2e12),
    eq("ORCL", "Technology", 4e11),
    eq("CRM", "Technology", 2.5e11),
    eq("JPM", "Financials", 6e11),
    eq("ADBE", "Technology", null),
  ];
  it("same sector, nearest market cap first, never itself", () => {
    expect(peersFor("AAPL", u, 2).map((p) => p.symbol)).toEqual(["MSFT", "ORCL"]);
  });
  it("none for an unknown symbol or a non-equity", () => {
    expect(peersFor("ZZZ", u)).toEqual([]);
  });
});

describe("what moved it (m2 §8.1, computed)", () => {
  const now = Date.parse("2026-12-10T21:00:00Z");
  const stories = [
    {
      slug: "a",
      title: "Apple falls on China data",
      eventTime: "2026-12-10T14:00:00Z",
      sourceCount: 3,
      tickers: ["AAPL"],
    },
    {
      slug: "b",
      title: "Old Apple story",
      eventTime: "2026-12-01T14:00:00Z",
      sourceCount: 5,
      tickers: ["AAPL"],
    },
    {
      slug: "c",
      title: "Nvidia climbs",
      eventTime: "2026-12-10T15:00:00Z",
      sourceCount: 4,
      tickers: ["NVDA"],
    },
  ];
  it("states the stored move and lists only coverage naming the company near it", () => {
    const w = whatMoved(
      {
        symbol: "AAPL",
        name: "Apple",
        changePct: -1.234,
        priceText: "$190.10",
        asOf: "2026-12-10T21:00:00Z",
      },
      stories,
      now,
    )!;
    expect(w.sentence).toBe(
      "Apple (AAPL) fell 1.23% to $190.10 in its latest stored session.",
    );
    expect(w.stories.map((s) => s.slug)).toEqual(["a"]);
  });
  it("says nothing without a stored move", () => {
    expect(
      whatMoved(
        { symbol: "AAPL", name: "Apple", changePct: null, priceText: "$1", asOf: null },
        stories,
        now,
      ),
    ).toBeNull();
  });
});
