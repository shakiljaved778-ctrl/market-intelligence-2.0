import { describe, expect, it } from "vitest";
import { isStale, pegRows, seriesRow } from "./dashboards";
import type { MacroSeries } from "@/lib/economy/read";

const NOW = Date.parse("2026-12-03T12:00:00Z");

function s(over: Partial<MacroSeries>): MacroSeries {
  return {
    id: "FRED:PCOPPUSDM",
    name: "Copper",
    unit: "USD/t",
    frequency: "monthly",
    source: "FRED (IMF primary commodity prices)",
    region: "Global",
    observations: [
      { date: "2026-09-01", value: 9000 },
      { date: "2026-10-01", value: 9450 },
    ],
    asOf: "2026-10-01",
    method: null,
    demo: false,
    ...over,
  };
}

describe("v3 Phase 2 dashboards", () => {
  it("a row carries the latest value, its change, source and date", () => {
    const r = seriesRow(s({}), NOW)!;
    expect(r.value).toBe(9450);
    expect(r.changePct).toBeCloseTo(5, 5);
    expect(r.asOf).toBe("2026-10-01");
    expect(r.cadence).toBe("monthly average");
    expect(r.stale).toBe(false);
  });

  it("a rate gets no percentage-change pill (a % of a % misleads)", () => {
    const r = seriesRow(s({ unit: "%", frequency: "daily" }), NOW)!;
    expect(r.changePct).toBeNull();
  });

  it("staleness follows the series' cadence", () => {
    expect(isStale({ frequency: "daily", asOf: "2026-11-20" }, NOW)).toBe(true);
    expect(isStale({ frequency: "monthly", asOf: "2026-10-01" }, NOW)).toBe(false);
    expect(isStale({ frequency: "annual", asOf: "2024-12-31" }, NOW)).toBe(false);
    expect(isStale({ frequency: "annual", asOf: "2022-12-31" }, NOW)).toBe(true);
  });

  it("an empty series is no row, never a zero", () => {
    expect(seriesRow(s({ observations: [], asOf: null }), NOW)).toBeNull();
  });

  it("pegs are pegs: no change, and a basket peg is a gap with its reason", () => {
    const { rows, gaps } = pegRows();
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) {
      expect(r.changePct).toBeNull();
      expect(r.cadence).toBe("pegged");
    }
    for (const g of gaps) expect(g.reason.length).toBeGreaterThan(0);
  });
});
