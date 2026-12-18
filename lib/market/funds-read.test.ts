import { describe, expect, it } from "vitest";
import { fundRow } from "./funds-read";

describe("ETF desk rows (7.1)", () => {
  it("computes day, one-month and year-to-date price returns from stored closes", () => {
    const closes = [
      { date: "2025-12-31", c: 100 },
      { date: "2026-11-17", c: 110 },
      { date: "2026-12-16", c: 118 },
      { date: "2026-12-17", c: 120 },
    ];
    const r = fundRow("SPY", "500 large US companies", closes)!;
    expect(r.close).toBe(120);
    expect(r.date).toBe("2026-12-17");
    expect(r.dayPct).toBeCloseTo(1.695, 2);
    expect(r.m1Pct).toBeCloseTo(9.09, 1);
    expect(r.ytdPct).toBeCloseTo(20, 5);
    expect(r.spark).toEqual([110, 118, 120]);
  });
  it("shows nothing for a fund with fewer than two closes", () => {
    expect(fundRow("X", "x", [{ date: "2026-12-17", c: 1 }])).toBeNull();
  });
});
