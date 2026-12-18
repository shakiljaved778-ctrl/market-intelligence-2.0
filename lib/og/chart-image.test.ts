import { describe, expect, it } from "vitest";
import { chartGeometry, MIN_CLOSES } from "./chart-image";

const closes = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    t: new Date(Date.UTC(2026, 5, 1) + i * 86_400_000).toISOString().slice(0, 10),
    o: 1,
    h: 1,
    l: 1,
    c: 100 + i,
    v: null,
  }));
const BOX = { x0: 100, x1: 1100, y0: 100, y1: 500 };

describe("story chart geometry (m2 §7.1)", () => {
  it("draws nothing from too few closes", () => {
    expect(chartGeometry(closes(MIN_CLOSES - 1), null, BOX)).toBeNull();
  });

  it("spans the box and marks the story's date", () => {
    const g = chartGeometry(closes(60), "2026-06-21", BOX)!;
    const pts = g.line.split(" ").map((p) => p.split(",").map(Number));
    expect(pts[0]).toEqual([100, 500]);
    expect(pts.at(-1)).toEqual([1100, 100]);
    expect(g.marker?.label).toBe("21 Jun 2026");
    expect(g.marker!.x).toBeGreaterThan(100);
    expect(g.lastLabel).toBe("to 30 Jul 2026");
  });

  it("marks nothing for a date outside the range", () => {
    expect(chartGeometry(closes(60), "2025-01-01", BOX)!.marker).toBeNull();
  });
});
