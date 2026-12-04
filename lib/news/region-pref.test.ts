import { describe, expect, it } from "vitest";
import { MIX_CONFIG } from "@/lib/news/mix";
import {
  isRegionPref,
  mixFor,
  railsFirst,
  REGION_PREFS,
  REGION_SHARES,
} from "./region-pref";

describe("region switcher (v3 Phase 6 B2)", () => {
  it("every preference's shares sum to 100", () => {
    for (const s of Object.values(REGION_SHARES)) {
      expect(Object.values(s).reduce((a, b) => a + b, 0)).toBe(100);
    }
  });

  it("global keeps the standard mix; a region swaps shares only", () => {
    expect(mixFor("global")).toBe(MIX_CONFIG);
    const q = mixFor("qatar");
    expect(q.shares.qatar).toBeGreaterThan(MIX_CONFIG.shares.qatar);
    // Backfill and freshness rules are the standard ones.
    expect(q.backfill).toEqual(MIX_CONFIG.backfill);
    expect(q.freshness).toEqual(MIX_CONFIG.freshness);
  });

  it("puts the chosen region's rail first, keeping the rest in order", () => {
    const rails = [
      { id: "global", bucket: "global" as const },
      { id: "qatar", bucket: "qatar" as const },
      { id: "uae", bucket: "uae" as const },
      { id: "me", bucket: "mena" as const },
    ];
    expect(railsFirst(rails, "uae").map((r) => r.id)).toEqual([
      "uae",
      "global",
      "qatar",
      "me",
    ]);
    expect(railsFirst(rails, "middle-east").map((r) => r.id)).toEqual([
      "me",
      "global",
      "qatar",
      "uae",
    ]);
    expect(railsFirst(rails, "global").map((r) => r.id)).toEqual([
      "global",
      "qatar",
      "uae",
      "me",
    ]);
  });

  it("validates cookie values", () => {
    for (const p of REGION_PREFS) expect(isRegionPref(p)).toBe(true);
    expect(isRegionPref("mars")).toBe(false);
    expect(isRegionPref(undefined)).toBe(false);
  });
});
