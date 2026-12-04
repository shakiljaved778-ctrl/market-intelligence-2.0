import { describe, expect, it } from "vitest";
import {
  downsample,
  formatMove,
  keyNumberParams,
  parseKeyNumber,
  sparkPoints,
} from "./key-number";

describe("share image key number (v3 Phase 7A)", () => {
  it("round-trips through the image URL", () => {
    const k = {
      label: "Brent crude",
      pct: -0.514,
      date: "2026-12-04",
      spark: [70, 71, 72.5],
    };
    const back = parseKeyNumber(new URLSearchParams(keyNumberParams(k)));
    expect(back).toEqual({
      label: "Brent crude",
      pct: -0.51,
      date: "2026-12-04",
      spark: [70, 71, 72.5],
    });
  });

  it("rejects anything malformed rather than drawing a wrong number", () => {
    const ok = { n: "Gold", p: "0.82", d: "2026-12-04" };
    expect(parseKeyNumber(new URLSearchParams(ok))).not.toBeNull();
    expect(parseKeyNumber(new URLSearchParams({ ...ok, p: "abc" }))).toBeNull();
    expect(parseKeyNumber(new URLSearchParams({ ...ok, p: "250" }))).toBeNull();
    expect(parseKeyNumber(new URLSearchParams({ ...ok, d: "yesterday" }))).toBeNull();
    expect(parseKeyNumber(new URLSearchParams({ ...ok, n: "" }))).toBeNull();
    expect(parseKeyNumber(new URLSearchParams({ p: "1", d: "2026-12-04" }))).toBeNull();
    // A one-point series draws no chart.
    expect(parseKeyNumber(new URLSearchParams({ ...ok, s: "5" }))?.spark).toEqual([]);
  });

  it("formats a move with glyph, sign and two decimals", () => {
    expect(formatMove(0.564)).toBe("▲ +0.56%");
    expect(formatMove(-0.514)).toBe("▼ −0.51%");
    expect(formatMove(0.001)).toBe("– 0.00%");
  });

  it("downsamples long series and keeps the last point", () => {
    const xs = Array.from({ length: 100 }, (_, i) => i);
    const d = downsample(xs, 40);
    expect(d).toHaveLength(40);
    expect(d[0]).toBe(0);
    expect(d[39]).toBe(99);
  });

  it("draws points inside the box", () => {
    const pts = sparkPoints([1, 3, 2], 100, 20).split(" ");
    expect(pts).toHaveLength(3);
    for (const p of pts) {
      const [x, y] = p.split(",").map(Number);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(100);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(20);
    }
    expect(sparkPoints([1], 100, 20)).toBe("");
  });
});
