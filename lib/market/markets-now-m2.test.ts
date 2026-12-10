import { afterEach, describe, expect, it, vi } from "vitest";
import { MARKETS_NOW, type NowItem } from "@/content/markets-now";
import { M2_WS3_PROXIES, marketsNowTabs, withWs3 } from "@/content/markets-now-m2";
import { TRACKED_SYMBOLS } from "@/lib/jobs/tracked";
import { buildRow, CRYPTO_TOP, topCoins, type NowInputs } from "./markets-now";
import type { Priced } from "./service";
import type { Quote } from "@/lib/providers/types";
import type { MacroSeries } from "@/lib/economy/read";

const NOW = Date.parse("2026-12-10T15:00:00Z");
const EMPTY: NowInputs = {
  quotes: new Map(),
  series: new Map(),
  fx: [],
  gcc: [],
  trends: {},
};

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

function coin(symbol: string, cap: number): Priced<Quote> {
  return {
    status: "ok",
    value: {
      symbol,
      priceUsd: 100,
      change: 1,
      changePct: 1,
      marketCapUsd: cap,
      asOf: "2026-12-10T14:55:00Z",
    } as unknown as Quote,
    source: "coingecko",
    asOf: "2026-12-10T14:55:00Z",
    delayMinutes: 0,
    demo: false,
  };
}

afterEach(() => vi.unstubAllEnvs());

describe("Mizaan 2.0 §6.4 — Markets tabs filled", () => {
  const tabs = withWs3(MARKETS_NOW);

  it("leaves no gap row outside the GCC tab", () => {
    for (const t of tabs.filter((t) => t.id !== "gcc"))
      for (const i of t.items)
        expect(i.source.kind, `${t.id}/${i.key}`).not.toBe("gap");
  });

  it("names each fund as a fund and a country fund by its country", () => {
    const all = tabs.flatMap((t) => t.items);
    for (const i of all.filter((i) => i.proxy)) expect(i.via).toMatch(/via [A-Z]+/);
    expect(all.find((i) => i.key === "ASHR")?.label).toBe("China A-shares");
    expect(all.find((i) => i.key === "EWY")?.label).toBe("South Korea");
    // The Shanghai Composite and KOSPI names are not claimed by a fund that does not track them.
    expect(all.some((i) => /Shanghai|KOSPI/.test(i.label))).toBe(false);
  });

  it("adds every GCC peg (KWD as a basket), SOFR, the 30-yr and the 2s10s spread", () => {
    const keys = tabs.flatMap((t) => t.items.map((i) => i.key));
    for (const k of ["USDBHD", "USDOMR", "USDKWD", "SOFR", "US30Y", "US2S10S"])
      expect(keys).toContain(k);
  });

  it("is off by default: the tabs are the existing ones", () => {
    expect(marketsNowTabs()).toBe(MARKETS_NOW);
  });

  it("quotes the new funds only with the flag (build-time list)", () => {
    for (const s of M2_WS3_PROXIES) expect(TRACKED_SYMBOLS).not.toContain(s);
  });
});

describe("series units", () => {
  const vix: NowItem = {
    key: "VIX",
    label: "VIX",
    source: { kind: "series", id: "FRED:VIXCLS", unit: "level" },
  };
  const spread: NowItem = {
    key: "US2S10S",
    label: "2s10s",
    source: { kind: "series", id: "FRED:T10Y2Y", unit: "bp" },
  };

  it("shows VIX as a level, never as money or converted to QAR", () => {
    const inputs = {
      ...EMPTY,
      series: new Map([
        [
          "FRED:VIXCLS",
          series("FRED:VIXCLS", [
            ["2026-12-08", 15.5],
            ["2026-12-09", 16.25],
          ]),
        ],
      ]),
    };
    const row = buildRow(vix, inputs, "QAR", NOW);
    expect(row.value).toBe("16.25");
    expect(row.change).toBe("+0.75");
  });

  it("shows the 2s10s spread in basis points with its sign", () => {
    const inputs = {
      ...EMPTY,
      series: new Map([
        [
          "FRED:T10Y2Y",
          series("FRED:T10Y2Y", [
            ["2026-12-08", 0.6],
            ["2026-12-09", -0.12],
          ]),
        ],
      ]),
    };
    const row = buildRow(spread, inputs, "USD", NOW);
    expect(row.value).toBe("−12 bp");
    expect(row.change).toBe("−72 bp");
  });
});

describe("pegs", () => {
  const kwd: NowItem = {
    key: "USDKWD",
    label: "USD/KWD",
    source: { kind: "peg", code: "KWD" },
  };

  it("labels KWD as a basket peg, never with an invented rate", () => {
    vi.stubEnv("NEXT_PUBLIC_FLAG_M2_WS3", "1");
    const row = buildRow(kwd, EMPTY, "USD", NOW);
    expect(row.value).toBe("Basket");
    expect(row.via).toMatch(/basket/i);
    expect(row.via).toMatch(/Central Bank of Kuwait/);
  });

  it("keeps the old empty row with the flag off", () => {
    expect(buildRow(kwd, EMPTY, "USD", NOW).value).toBeNull();
  });

  it("shows BHD and OMR at their official pegs", () => {
    const bhd: NowItem = {
      key: "B",
      label: "USD/BHD",
      source: { kind: "peg", code: "BHD" },
    };
    const omr: NowItem = {
      key: "O",
      label: "USD/OMR",
      source: { kind: "peg", code: "OMR" },
    };
    expect(buildRow(bhd, EMPTY, "USD", NOW).value).toBe("0.3760");
    expect(buildRow(omr, EMPTY, "USD", NOW).value).toBe("0.3845");
  });
});

describe("crypto top 10 by stored market cap", () => {
  const syms = [
    "BTC",
    "ETH",
    "SOL",
    "XRP",
    "BNB",
    "DOGE",
    "ADA",
    "TRX",
    "LINK",
    "AVAX",
    "DOT",
    "LTC",
  ];
  const items: NowItem[] = [
    {
      key: "US2Y",
      label: "2y",
      source: { kind: "series", id: "FRED:DGS2", unit: "pct" },
    },
    ...syms.map(
      (s): NowItem => ({
        key: s,
        label: s,
        source: { kind: "quote", symbol: s, provider: "coingecko" },
      }),
    ),
  ];
  // Caps descending in reverse list order, so LTC is the largest.
  const quotes = new Map(syms.map((s, i) => [s, coin(s, (i + 1) * 1e9)]));
  const inputs = { ...EMPTY, quotes };
  const rows = items.map((i) => buildRow(i, inputs, "USD", NOW));

  it("keeps other rows first and lists the 10 largest coins, largest first", () => {
    const out = topCoins(items, rows, inputs, true);
    expect(out[0]!.key).toBe("US2Y");
    const coins = out.slice(1).map((r) => r.key);
    expect(coins).toHaveLength(CRYPTO_TOP);
    expect(coins[0]).toBe("LTC");
    expect(coins).not.toContain("BTC");
  });

  it("passes rows through unchanged with the flag off", () => {
    expect(topCoins(items, rows, inputs, false)).toBe(rows);
  });
});

describe("market strip (m2 §6.7)", () => {
  it("lists thirteen markets, each an existing Markets Now item", async () => {
    const { STRIP_KEYS } = await import("@/content/market-strip");
    const keys = new Set(MARKETS_NOW.flatMap((t) => t.items.map((i) => i.key)));
    expect(STRIP_KEYS).toHaveLength(13);
    for (const k of STRIP_KEYS) expect(keys.has(k), k).toBe(true);
  });
});
