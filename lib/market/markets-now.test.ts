import { describe, expect, it } from "vitest";
import { MARKETS_NOW, type NowItem } from "@/content/markets-now";
import {
  buildMarketsNow,
  buildRow,
  lastUpdated,
  latencyOf,
  NO_CURRENT_VALUE,
  nowSymbols,
  type NowInputs,
} from "./markets-now";
import type { Priced } from "./service";
import type { Quote } from "@/lib/providers/types";
import type { MacroSeries } from "@/lib/economy/read";

const NOW = Date.parse("2026-11-30T15:00:00Z");

function quote(
  symbol: string,
  price: number,
  change: number,
  asOf: string,
): Priced<Quote> {
  return {
    status: "ok",
    value: {
      symbol,
      priceUsd: price,
      change,
      changePct: (change / (price - change)) * 100,
      prevClose: price - change,
      asOf,
    } as unknown as Quote,
    source: "finnhub",
    asOf,
    delayMinutes: 0,
    demo: false,
  };
}

function series(id: string, obs: [string, number][]): MacroSeries {
  return {
    id,
    name: id,
    unit: "%",
    frequency: "daily",
    source: "fred",
    region: "US",
    observations: obs.map(([date, value]) => ({ date, value })),
    asOf: obs.at(-1)?.[0] ?? null,
    method: null,
    demo: false,
  };
}

const EMPTY: NowInputs = {
  quotes: new Map(),
  series: new Map(),
  fx: [],
  gcc: [],
  trends: {},
};

const item = (source: NowItem["source"], label = "X"): NowItem => ({
  key: label,
  label,
  source,
});

describe("Markets Now rows", () => {
  it("a gap row never shows a number, and states why", () => {
    const r = buildRow(item({ kind: "gap", reason: "No source" }), EMPTY, "USD", NOW);
    expect(r.value).toBeNull();
    expect(r.changePct).toBeNull();
    expect(r.gap).toBe("No source");
  });

  it("a missing quote is a dash with a reason, not a stale number", () => {
    const r = buildRow(item({ kind: "quote", symbol: "SPY" }), EMPTY, "USD", NOW);
    expect(r.value).toBeNull();
    expect(r.gap).toBe(NO_CURRENT_VALUE);
  });

  it("a stored quote carries value, signed change, stamp and latency", () => {
    const inputs = {
      ...EMPTY,
      quotes: new Map([["SPY", quote("SPY", 600, -3, "2026-11-30T14:50:00Z")]]),
    };
    const r = buildRow(item({ kind: "quote", symbol: "SPY" }), inputs, "USD", NOW);
    expect(r.value).toBe("$600.00");
    expect(r.change).toBe("−$3.00");
    expect(r.stamp).toContain("Finnhub");
    expect(r.latency).toBe("live");
  });

  it("a crypto row ignores a same-ticker fund from another provider", () => {
    const fund = {
      ...quote("BTC", 25.75, -0.71, "2026-11-30T14:50:00Z"),
      source: "finnhub",
    };
    const inputs = { ...EMPTY, quotes: new Map([["BTC", fund]]) };
    const r = buildRow(
      item({ kind: "quote", symbol: "BTC", provider: "coingecko" }),
      inputs,
      "USD",
      NOW,
    );
    expect(r.value).toBeNull();
    const coin = { ...fund, source: "coingecko" };
    const ok = buildRow(
      item({ kind: "quote", symbol: "BTC", provider: "coingecko" }),
      { ...EMPTY, quotes: new Map([["BTC", coin]]) },
      "USD",
      NOW,
    );
    expect(ok.value).toBe("$25.75");
  });

  it("an old quote is labelled Delayed, never Live", () => {
    expect(latencyOf("2026-11-30T13:00:00Z", 0, NOW)).toBe("delayed");
    expect(latencyOf("2026-11-30T14:55:00Z", 15, NOW)).toBe("delayed");
    expect(latencyOf(null, 0, NOW)).toBe("delayed");
  });

  it("a yield is never converted to QAR and its change is in points", () => {
    const inputs = {
      ...EMPTY,
      series: new Map([
        [
          "FRED:DGS10",
          series("FRED:DGS10", [
            ["2026-11-26", 4.2],
            ["2026-11-27", 4.25],
          ]),
        ],
      ]),
    };
    const r = buildRow(
      item({ kind: "series", id: "FRED:DGS10", unit: "pct" }),
      inputs,
      "QAR",
      NOW,
    );
    expect(r.value).toBe("4.25%");
    expect(r.change).toBe("+0.05 pp");
    expect(r.latency).toBe("daily");
  });

  it("a daily series older than SERIES_MAX_AGE_DAYS is not shown", () => {
    const inputs = {
      ...EMPTY,
      series: new Map([["FRED:DGS2", series("FRED:DGS2", [["2026-11-01", 4]])]]),
    };
    const r = buildRow(
      item({ kind: "series", id: "FRED:DGS2", unit: "pct" }),
      inputs,
      "USD",
      NOW,
    );
    expect(r.value).toBeNull();
  });

  it("pegs show the official rate, labelled as a peg", () => {
    const r = buildRow(item({ kind: "peg", code: "QAR" }), EMPTY, "USD", NOW);
    expect(r.value).toBe("3.6400");
    expect(r.latency).toBe("peg");
    expect(r.stamp).toContain("pegged");
  });

  it("a Gulf index without a licensed feed shows the feed reason", () => {
    const r = buildRow(
      item({ kind: "gccIndex", symbol: "DSM", fallback: "Needs a licensed feed" }),
      EMPTY,
      "USD",
      NOW,
    );
    expect(r.value).toBeNull();
    expect(r.gap).toBe("Needs a licensed feed");
  });

  it("Last updated ignores daily and peg values", () => {
    const inputs = {
      ...EMPTY,
      quotes: new Map([["SPY", quote("SPY", 600, 1, "2026-11-30T14:50:00Z")]]),
    };
    const tabs = buildMarketsNow(MARKETS_NOW, inputs, "USD", NOW);
    expect(lastUpdated(tabs)).toBe("2026-11-30T14:50:00.000Z");
    expect(lastUpdated(buildMarketsNow(MARKETS_NOW, EMPTY, "USD", NOW))).toBeNull();
  });
});

describe("Markets Now configuration", () => {
  const all = MARKETS_NOW.flatMap((t) => t.items);

  it("has the seven tabs of the brief", () => {
    expect(MARKETS_NOW.map((t) => t.label)).toEqual([
      "US",
      "Europe",
      "Asia",
      "GCC",
      "Commodities",
      "FX",
      "Rates & Crypto",
    ]);
  });

  it("a fund is always labelled 'via' its symbol, never as the index itself", () => {
    for (const i of all) {
      if (i.source.kind !== "quote" || ["BTC", "ETH"].includes(i.source.symbol))
        continue;
      expect(i.via, i.key).toContain(`via ${i.source.symbol}`);
    }
    const labels = all.filter((i) => i.source.kind === "quote").map((i) => i.label);
    for (const index of ["FTSE 100", "DAX", "Nikkei 225", "Hang Seng", "Sensex", "DXY"])
      expect(labels).not.toContain(index);
  });

  it("reads only symbols the quotes job already refreshes", async () => {
    const { TRACKED_SYMBOLS } = await import("@/lib/jobs/tracked");
    for (const s of nowSymbols().quotes) expect(TRACKED_SYMBOLS).toContain(s);
  });
});

describe("Markets Now trust labels (v3 Phase 1, trustV3)", () => {
  // 02:00 UTC 3 Dec 2026: Tokyo is open (11:00 JST); New York closed at 16:00 on 2 Dec.
  const T = Date.parse("2026-12-03T02:00:00Z");
  const inputs: NowInputs = {
    ...EMPTY,
    quotes: new Map([
      ["EWJ", quote("EWJ", 70, 0.5, "2026-12-02T21:00:00Z")],
      ["SPY", quote("SPY", 600, -3, "2026-12-02T21:00:00Z")],
    ]),
  };

  it("off: rows and chips are exactly as before", () => {
    const off = buildMarketsNow(MARKETS_NOW, inputs, "USD", T);
    const on = buildMarketsNow(MARKETS_NOW, inputs, "USD", T, { trust: false });
    expect(on).toEqual(off);
    const asia = off.find((t) => t.id === "asia")!;
    expect(asia.rows.find((r) => r.key === "EWJ")!.via).toBe("MSCI Japan · via EWJ");
    expect(asia.rows.every((r) => r.stateLabel === null)).toBe(true);
  });

  it("L1: a fund row is labelled 'ETF proxy', never as the index", () => {
    const tabs = buildMarketsNow(MARKETS_NOW, inputs, "USD", T, { trust: true });
    const us = tabs.find((t) => t.id === "us")!;
    expect(us.rows.find((r) => r.key === "SPY")!.via).toBe("ETF proxy · SPY");
    const asia = tabs.find((t) => t.id === "asia")!;
    expect(asia.rows.find((r) => r.key === "EWJ")!.via).toBe(
      "ETF proxy · MSCI Japan via EWJ",
    );
    // A real rate or peg is not a proxy.
    const fx = tabs.find((t) => t.id === "fx")!;
    expect(fx.rows.find((r) => r.key === "USDQAR")!.via).toBe("official peg");
  });

  it("L2: the Tokyo chip shows Tokyo's state; the US fund's label shows the US close", () => {
    const tabs = buildMarketsNow(MARKETS_NOW, inputs, "USD", T, { trust: true });
    const asia = tabs.find((t) => t.id === "asia")!;
    expect(asia.sessions[0]).toMatchObject({
      label: "Tokyo market",
      stateLabel: "Open",
    });
    expect(asia.rows.find((r) => r.key === "EWJ")!.stateLabel).toBe("At close");
    // A row without a value carries no state label.
    expect(asia.rows.find((r) => r.key === "EWH")!.stateLabel).toBeNull();
  });

  it("every ETF-backed quote row in the config names its proxy", () => {
    for (const t of MARKETS_NOW)
      for (const i of t.items)
        if (i.source.kind === "quote" && i.via?.includes("via "))
          expect(i.proxy, i.key).toBe(i.via.match(/via ([A-Z]+)/)![1]);
  });
});
