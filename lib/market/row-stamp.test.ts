import { describe, expect, it } from "vitest";
import { rowItemOfStamp, rowStamp, sessionDay } from "./row-stamp";

describe("row stamp (front page enhancement E1)", () => {
  it("prints one line when every value is from the same session", () => {
    const r = rowStamp([
      {
        key: "SPY",
        asOf: "2026-12-17T21:00:00Z",
        state: "close",
        tz: "America/New_York",
      },
      {
        key: "QQQ",
        asOf: "2026-12-17T21:00:00Z",
        state: "close",
        tz: "America/New_York",
      },
      { key: "US10Y", asOf: "2026-12-17", state: "close" },
    ]);
    expect(r.row).toBe("Close, 17 Dec");
    expect(r.notes.size).toBe(0);
  });

  it("dates an older value on its own (Brent from 15 Dec beside a 17 Dec row)", () => {
    const r = rowStamp([
      {
        key: "SPY",
        asOf: "2026-12-17T21:00:00Z",
        state: "close",
        tz: "America/New_York",
      },
      {
        key: "QQQ",
        asOf: "2026-12-17T21:00:00Z",
        state: "close",
        tz: "America/New_York",
      },
      { key: "BRENT", asOf: "2026-12-15", state: "close" },
    ]);
    expect(r.row).toBe("Close, 17 Dec");
    expect(r.notes.get("BRENT")).toBe("15 Dec");
    expect(r.notes.has("SPY")).toBe(false);
  });

  it("dates a close in its own market, not in Doha", () => {
    // 16:00 New York on 17 Dec is already 18 Dec in Doha.
    expect(
      sessionDay({
        key: "SPY",
        asOf: "2026-12-17T21:00:00Z",
        state: "close",
        tz: "America/New_York",
      }),
    ).toBe("2026-12-17");
    // An intraday value is dated in Doha.
    expect(
      sessionDay({ key: "BTC", asOf: "2026-12-17T22:30:00Z", state: "live" }),
    ).toBe("2026-12-18");
  });

  it("says Delayed when the row is a delayed intraday session", () => {
    const r = rowStamp([
      { key: "SPY", asOf: "2026-12-18T15:05:00Z", state: "delayed" },
      { key: "QQQ", asOf: "2026-12-18T15:06:00Z", state: "delayed" },
      {
        key: "GLD",
        asOf: "2026-12-17T21:00:00Z",
        state: "close",
        tz: "America/New_York",
      },
    ]);
    expect(r.row).toBe("Delayed, 18 Dec");
    expect(r.notes.get("GLD")).toBe("17 Dec");
  });

  it("leaves pegs and empty values out, and returns no line with nothing dated", () => {
    expect(
      rowItemOfStamp("QAR", { source: "qcb", asOf: "2026-01-01", cadence: "pegged" })
        .state,
    ).toBeNull();
    expect(rowStamp([{ key: "X", asOf: null, state: null }]).row).toBeNull();
  });

  it("reads a stored stamp's state", () => {
    expect(
      rowItemOfStamp("A", {
        source: "finnhub",
        asOf: "2026-12-17T21:00:00Z",
        status: "eod",
      }).state,
    ).toBe("close");
    expect(
      rowItemOfStamp("B", {
        source: "finnhub",
        asOf: "2026-12-18T15:00:00Z",
        delayMinutes: 15,
      }).state,
    ).toBe("delayed");
    expect(rowItemOfStamp("C", { source: "fred", asOf: "2026-12-15" }).state).toBe(
      "close",
    );
    expect(
      rowItemOfStamp("D", {
        source: "ecb",
        asOf: "2026-12-17",
        cadence: "daily fixing",
      }).state,
    ).toBe("fixing");
  });

  it("labels sample data instead of dating it", () => {
    const r = rowStamp([
      { key: "a", asOf: "2026-12-17T21:00:00Z", state: "close", demo: true },
      { key: "b", asOf: "2026-12-17T21:00:00Z", state: "close" },
    ]);
    expect(r.row).toBe("Demo data — not market data");
  });
});

describe("closed market (upgrade brief A5)", () => {
  it("says Closed with the last close date instead of Live on a holiday", () => {
    const items = [
      { key: "SPY", asOf: "2027-01-01T05:00:00Z", state: "live" as const },
      { key: "QQQ", asOf: "2027-01-01T05:00:00Z", state: "live" as const },
    ];
    expect(rowStamp(items).row).toBe("Live, 1 Jan");
    expect(rowStamp(items, { closedSince: "2026-12-31" }).row).toBe("Closed, 31 Dec");
  });
});
