import { describe, expect, it } from "vitest";
import { gccProvider, noneProvider, validLevel } from "./gcc";

describe("GCC index provider (m2 §6.4)", () => {
  it("is 'none' until a licensed vendor is configured", async () => {
    expect(gccProvider({}).id).toBe("none");
    expect(gccProvider({ GCC_PROVIDER: "some-vendor" }).id).toBe("none");
    expect(await noneProvider.indices(["DSM"])).toEqual([]);
  });

  it("only accepts real levels", () => {
    const base = {
      symbol: "DSM",
      level: 10_500,
      change: 12,
      changePct: 0.11,
      asOf: "2026-12-09T10:30:00Z",
      state: "eod" as const,
      delayMinutes: 0,
    };
    expect(validLevel(base)).toBe(true);
    expect(validLevel({ ...base, level: 0 })).toBe(false);
    expect(validLevel({ ...base, asOf: "soon" })).toBe(false);
  });
});
