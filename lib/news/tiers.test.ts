import EDITORIAL from "@/config/m2-editorial.json";
import { describe, expect, it } from "vitest";
import { storyTier, supportedOnly, tier2Body } from "./tiers";

describe("story tiers (5.9)", () => {
  it("assigns tiers by sources and materiality (config/m2-editorial.json)", () => {
    expect(storyTier(4, 10)).toBe(1);
    expect(storyTier(2, 10)).toBe(2);
    expect(storyTier(1, 55)).toBe(2);
    // Tier 3 only below tier2MinMateriality (0 in the owner's interim values).
    expect(storyTier(1, EDITORIAL.tier2MinMateriality - 1)).toBe(3);
    expect(storyTier(1, EDITORIAL.tier2MinMateriality)).toBe(2);
  });

  it("Tier 2 keeps the lead and details only, within the word cap", () => {
    const md = `Gold fell 0.8% after the Fed decision.

## The details

Gold retreated from a two-week high.

## Background

Gold is often seen as a hedge.

## What to watch

The next Fed meeting.`;
    const out = tier2Body(md);
    expect(out).toContain("Gold fell 0.8%");
    expect(out).toContain("## The details");
    expect(out).not.toMatch(/Background|hedge|What to watch/);
    const long = Array.from(
      { length: 60 },
      (_, i) => `Sentence number ${i} has five words.`,
    ).join(" ");
    expect(tier2Body(long, 50).split(/\s+/).length).toBeLessThanOrEqual(50);
  });
});

describe("claim support (5.7)", () => {
  it("removes sentences with figures the sources do not state", () => {
    const r = supportedOnly(
      "Gold fell 0.8% to $346.38. Analysts expect a 5% rebound. In 2026 the Fed held.",
      ["Gold retreats 0.8% from a two-week high", "GLD closed at $346.38"],
    );
    expect(r.md).toBe("Gold fell 0.8% to $346.38. In 2026 the Fed held.");
    expect(r.removed).toEqual(["Analysts expect a 5% rebound."]);
  });
});
