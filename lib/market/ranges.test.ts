import { describe, expect, it } from "vitest";
import { availableRanges } from "./ranges";
import type { Candle } from "@/lib/providers/types";

const NOW = new Date("2026-12-10T12:00:00Z");
const days = (n: number): Candle[] =>
  Array.from({ length: n }, (_, i) => ({
    t: new Date(NOW.getTime() - (n - i) * 86_400_000).toISOString().slice(0, 10),
    o: 1,
    h: 1,
    l: 1,
    c: 1,
    v: null,
  }));

describe("chart ranges (m2 §6.6)", () => {
  it("offers every daily range for five years of history", () => {
    expect(availableRanges(days(5 * 365), { "1D": 0, "5D": 0 }, NOW)).toEqual([
      "1M",
      "6M",
      "YTD",
      "1Y",
      "5Y",
    ]);
  });

  it("hides ranges the history does not reach (a recent listing)", () => {
    expect(availableRanges(days(40), { "1D": 0, "5D": 0 }, NOW)).toEqual(["1M"]);
  });

  it("offers intraday ranges only with stored intraday bars", () => {
    expect(availableRanges([], { "1D": 30, "5D": 1 }, NOW)).toEqual(["1D"]);
  });

  it("offers nothing when nothing is stored", () => {
    expect(availableRanges([], { "1D": 0, "5D": 0 }, NOW)).toEqual([]);
  });
});
