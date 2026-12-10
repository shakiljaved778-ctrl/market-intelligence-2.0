import { describe, expect, it } from "vitest";
import type { NowItem } from "@/content/markets-now";
import type { NowInputs } from "./markets-now";
import { listedState, quoteOf, quoteStamp } from "./quote-shape";
import type { Priced } from "./service";
import type { Quote } from "@/lib/providers/types";
import type { MacroSeries } from "@/lib/economy/read";

const EMPTY: NowInputs = {
  quotes: new Map(),
  series: new Map(),
  fx: [],
  gcc: [],
  trends: {},
};
// Wednesday 10 Dec 2026, 15:00 UTC = 10:00 New York (NYSE open).
const OPEN = Date.parse("2026-12-10T15:00:00Z");
// 03:00 UTC = 22:00 New York the evening before (closed).
const CLOSED = Date.parse("2026-12-10T03:00:00Z");

function priced(asOf: string, delay = 0, source = "finnhub"): Priced<Quote> {
  return {
    status: "ok",
    value: { priceUsd: 600, change: 3, changePct: 0.5 } as unknown as Quote,
    source,
    asOf,
    delayMinutes: delay,
    demo: false,
  };
}

const spy: NowItem = {
  key: "SPY",
  label: "S&P 500",
  via: "via SPY ETF",
  proxy: "SPY",
  source: { kind: "quote", symbol: "SPY" },
};

describe("one quote shape (m2 §6.1)", () => {
  it("a US price in session is live, with provider, time zone and proxy", () => {
    const q = quoteOf(
      spy,
      { ...EMPTY, quotes: new Map([["SPY", priced("2026-12-10T14:58:00Z")]]) },
      OPEN,
    );
    expect(q).toMatchObject({
      symbol: "SPY",
      value: 600,
      currency: "USD",
      provider: "finnhub",
      exchangeTz: "America/New_York",
      state: "live",
      proxyOf: "SPY",
    });
  });

  it("a delayed feed is delayed; a closed market shows the prior close", () => {
    expect(listedState("NYSE", "2026-12-10T14:58:00Z", 15, false, OPEN)).toBe(
      "delayed",
    );
    expect(listedState("NYSE", "2026-12-09T21:00:00Z", 0, false, CLOSED)).toBe(
      "prior_close",
    );
    // In session but nothing printed today yet: still yesterday's close.
    expect(listedState("NYSE", "2026-12-09T21:00:00Z", 0, false, OPEN)).toBe(
      "prior_close",
    );
  });

  it("FRED is a daily close, ECB a fixing, a GCC peg a peg", () => {
    const series: MacroSeries = {
      id: "FRED:DGS10",
      name: "10y",
      unit: "%",
      frequency: "daily",
      source: "FRED (US Treasury)",
      region: "US",
      observations: [
        { date: "2026-12-08", value: 4.1 },
        { date: "2026-12-09", value: 4.15 },
      ],
      asOf: "2026-12-09",
      method: null,
      demo: false,
    };
    const ten = quoteOf(
      {
        key: "US10Y",
        label: "10y",
        source: { kind: "series", id: "FRED:DGS10", unit: "pct" },
      },
      { ...EMPTY, series: new Map([["FRED:DGS10", series]]) },
      OPEN,
    );
    expect(ten).toMatchObject({
      value: 4.15,
      currency: "%",
      state: "eod",
      asOfUtc: "2026-12-09",
    });
    expect(ten.change).toBeCloseTo(0.05);

    const eur = quoteOf(
      { key: "EURUSD", label: "EUR/USD", source: { kind: "fx", symbol: "EURUSD" } },
      {
        ...EMPTY,
        fx: [
          {
            symbol: "EURUSD",
            name: "EUR/USD",
            value: 1.08,
            changePct: 0.1,
            source: "ECB reference rate",
            asOf: "2026-12-09",
            cadence: "daily fixing",
            demo: false,
          },
        ],
      },
      OPEN,
    );
    expect(eur.state).toBe("fixing");

    const qar = quoteOf(
      { key: "USDQAR", label: "USD/QAR", source: { kind: "peg", code: "QAR" } },
      EMPTY,
      OPEN,
    );
    expect(qar).toMatchObject({
      value: 3.64,
      state: "peg",
      provider: "Qatar Central Bank",
    });
  });

  it("nothing stored gives a null value and no stamp, never a number", () => {
    const q = quoteOf(spy, EMPTY, OPEN);
    expect(q.value).toBeNull();
    expect(quoteStamp(q)).toBeNull();
  });
});

describe("compact stamp (m2 §6.2)", () => {
  it("always carries the year, the provider and the state", () => {
    const close = quoteOf(
      spy,
      { ...EMPTY, quotes: new Map([["SPY", priced("2026-12-09T21:00:00Z")]]) },
      CLOSED,
    );
    // A 16:00 New York close is dated in New York (already 10 Dec in Doha).
    expect(quoteStamp(close)).toBe("Prior close · Finnhub · 9 Dec 2026");
    const delayed = quoteOf(
      spy,
      { ...EMPTY, quotes: new Map([["SPY", priced("2026-12-10T14:58:00Z", 15)]]) },
      OPEN,
    );
    expect(quoteStamp(delayed)).toBe(
      "Delayed 15 min · Finnhub · 10 Dec 2026, 17:58 Doha",
    );
  });

  it("a peg names its central bank and no time", () => {
    const qar = quoteOf(
      { key: "USDQAR", label: "USD/QAR", source: { kind: "peg", code: "QAR" } },
      EMPTY,
      OPEN,
    );
    expect(quoteStamp(qar)).toBe("Official peg · Qatar Central Bank");
  });
});
