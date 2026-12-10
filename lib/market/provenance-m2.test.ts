import { afterEach, describe, expect, it, vi } from "vitest";
import { stampText, stampTextM2 } from "./provenance";

describe("Mizaan 2.0 timestamp model (6.2, audit #8)", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("states a US close as Prior close in New York time with Doha beside it", () => {
    // 10 Dec 2026 00:00 Doha = 9 Dec 2026 16:00 New York.
    expect(
      stampTextM2({ source: "finnhub", asOf: "2026-12-09T21:00:00Z", status: "eod" }),
    ).toBe("Finnhub · Prior close · 9 Dec 2026, 16:00 New York (00:00 Doha)");
  });

  it("always carries the year", () => {
    expect(stampTextM2({ source: "coingecko", asOf: "2026-12-10T06:40:00Z" })).toBe(
      "CoinGecko · 10 Dec 2026, 09:40 Doha",
    );
    expect(
      stampTextM2({ source: "FRED (EIA)", asOf: "2026-12-08", cadence: "daily" }),
    ).toBe("FRED (EIA) · 8 Dec 2026 · daily");
  });

  it("uses the stated exchange zone and keeps a delay", () => {
    expect(
      stampTextM2({
        source: "fmp",
        asOf: "2026-12-09T16:30:00Z",
        status: "eod",
        exchangeTz: "Europe/London",
      }),
    ).toBe("FMP · Prior close · 9 Dec 2026, 16:30 London (19:30 Doha)");
    expect(
      stampTextM2({
        source: "finnhub",
        asOf: "2026-12-09T15:00:00Z",
        delayMinutes: 15,
      }),
    ).toBe("Finnhub · 9 Dec 2026, 18:00 Doha · 15 min delayed");
  });

  it("stampText switches to the new model only with the flag on", () => {
    const s = {
      source: "finnhub",
      asOf: "2026-12-09T21:00:00Z",
      status: "eod" as const,
    };
    vi.stubEnv("NEXT_PUBLIC_FLAG_M2_WS1", "");
    expect(stampText(s)).toBe("Finnhub · 10 Dec, 00:00 AST · close");
    vi.stubEnv("NEXT_PUBLIC_FLAG_M2_WS1", "1");
    expect(stampText(s)).toContain("Prior close · 9 Dec 2026, 16:00 New York");
  });
});
