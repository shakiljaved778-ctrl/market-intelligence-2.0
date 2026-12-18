import { describe, expect, it } from "vitest";
import {
  barSet,
  breadth,
  lastMove,
  marketWrap,
  signedPct,
  sliceRange,
  summarise,
  type DailyClose,
} from "./market-board";

/** Weekday closes from `start`, one per day, from a list of prices. */
function series(start: string, prices: number[]): DailyClose[] {
  const d = new Date(`${start}T00:00:00Z`);
  return prices.map((c) => {
    const out = { date: d.toISOString().slice(0, 10), c };
    d.setUTCDate(d.getUTCDate() + 1);
    return out;
  });
}

describe("market board (front page enhancement, Phase 2)", () => {
  it("takes the latest session's move from the last two closes", () => {
    const m = lastMove(series("2026-12-16", [696.2, 719.05]))!;
    expect(m.date).toBe("2026-12-17");
    expect(m.changePct).toBeCloseTo(3.282, 2);
    expect(lastMove(series("2026-12-17", [1]))).toBeNull();
  });

  it("slices ranges back from the latest close; YTD keeps last year's final close", () => {
    const s = series(
      "2025-12-20",
      Array.from({ length: 400 }, (_, i) => 100 + i),
    );
    const ytd = sliceRange(s, "YTD");
    expect(ytd[0]!.date < `${s.at(-1)!.date.slice(0, 4)}-01-01`).toBe(true);
    expect(sliceRange(s, "1M").length).toBeLessThan(sliceRange(s, "6M").length);
    const sum = summarise(s, "1Y")!;
    expect(sum.min).toBeLessThan(sum.max);
    expect(sum.last.date).toBe(s.at(-1)!.date);
  });

  it("sorts sector bars best to worst and drops funds that stopped updating", () => {
    const closes = new Map([
      ["XLK", series("2026-12-16", [100, 104])],
      ["XLE", series("2026-12-16", [100, 98])],
      ["XLU", series("2026-12-16", [100, 101])],
      ["XLB", series("2026-11-01", [100, 120])], // stale: last close 2 Nov
    ]);
    const b = barSet(
      [
        { symbol: "XLE", label: "Energy" },
        { symbol: "XLK", label: "Technology" },
        { symbol: "XLU", label: "Utilities" },
        { symbol: "XLB", label: "Materials" },
      ],
      closes,
    );
    expect(b.items.map((i) => i.symbol)).toEqual(["XLK", "XLU", "XLE"]);
    expect(b.date).toBe("2026-12-17");
    expect(b.older.size).toBe(0);
  });

  it("counts risers and fallers and lists the top and bottom five", () => {
    const rows = [5, 3, -2, 0, 1, -7, 2, 4, -1, 6].map((c, i) => ({
      symbol: `S${i}`,
      name: `S${i}`,
      changePct: c,
    }));
    const b = breadth(rows);
    expect([b.risers, b.fallers, b.unchanged]).toEqual([6, 3, 1]);
    expect(b.top.map((r) => r.changePct)).toEqual([6, 5, 4, 3, 2]);
    expect(b.bottom.map((r) => r.changePct)).toEqual([-7, -2, -1]);
  });

  it("shows the Market wrap only on a 2% day for SPY or QQQ (17 Dec replay)", () => {
    const spy = lastMove(series("2026-12-16", [696.2, 719.05]));
    const qqq = lastMove(series("2026-12-16", [600, 626.7]));
    const sectors = barSet(
      [
        { symbol: "XLK", label: "Technology" },
        { symbol: "XLE", label: "Energy" },
      ],
      new Map([
        ["XLK", series("2026-12-16", [100, 105])],
        ["XLE", series("2026-12-16", [100, 99])],
      ]),
    );
    const wrap = marketWrap(
      [
        { symbol: "SPY", label: "S&P 500", move: spy },
        { symbol: "QQQ", label: "Nasdaq 100", move: qqq },
      ],
      sectors,
      [{ symbol: "AMD", name: "AMD", changePct: 11.6 }],
      2,
    )!;
    expect(wrap.date).toBe("2026-12-17");
    expect(wrap.strongest?.symbol).toBe("XLK");
    expect(wrap.weakest?.symbol).toBe("XLE");
    expect(wrap.movers[0]?.symbol).toBe("AMD");

    const quiet = lastMove(series("2026-12-16", [700, 703]));
    expect(
      marketWrap([{ symbol: "SPY", label: "S&P 500", move: quiet }], sectors, [], 2),
    ).toBeNull();
  });

  it("always signs a percentage", () => {
    expect(signedPct(3.29)).toBe("+3.29%");
    expect(signedPct(-1.2)).toBe("−1.20%");
    expect(signedPct(0)).toBe("0.00%");
  });
});
