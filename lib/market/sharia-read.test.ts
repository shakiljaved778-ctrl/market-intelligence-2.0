import { describe, expect, it } from "vitest";
import { rebaseTogether } from "./sharia-read";

const days = (n: number, f: (i: number) => number) =>
  Array.from({ length: n }, (_, i) => ({
    date: new Date(Date.UTC(2026, 0, 1) + i * 86_400_000).toISOString().slice(0, 10),
    c: f(i),
  }));

describe("SPUS against SPY (8.4)", () => {
  it("starts both at 100 on their first common date", () => {
    const r = rebaseTogether(
      days(300, (i) => 50 + i),
      days(300, (i) => 400 + 2 * i),
      10,
    )!;
    expect(r.a[0]!.v).toBe(100);
    expect(r.b[0]!.v).toBe(100);
    expect(r.a.length).toBe(r.b.length);
  });
  it("waits until both have a year of stored closes", () => {
    expect(
      rebaseTogether(
        days(30, () => 1),
        days(30, () => 1),
      ),
    ).toBeNull();
  });
});
