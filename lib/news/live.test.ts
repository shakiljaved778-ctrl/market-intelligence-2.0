import { describe, expect, it } from "vitest";
import type { WireCluster } from "@/lib/news/read";
import { LIVE_TICKER_SIZE, headlineKey, liveTicker } from "./live";

const NOW = Date.parse("2026-11-19T18:00:00.000Z");
const hoursAgo = (h: number) => new Date(NOW - h * 3_600_000).toISOString();

function story(slug: string, ageH: number, ids: number[] = [1], section = "markets") {
  return {
    slug,
    title: slug,
    eventTime: hoursAgo(ageH),
    articleIds: ids,
    section,
  } as unknown as WireCluster;
}

describe("liveTicker", () => {
  it("puts the editor-flagged live story first, then the newest fresh stories", () => {
    const ranked = [
      story("old-but-high", 30),
      story("fresh-2h", 2),
      story("anthropic-ipo", 9, [90101, 90102]),
      story("fresh-1h", 1),
    ];
    const items = liveTicker(ranked, new Set([90101]), NOW);
    expect(items.map((i) => i.cluster.slug)).toEqual([
      "anthropic-ipo",
      "fresh-1h",
      "fresh-2h",
    ]);
    expect(items[0]!.flagged).toBe(true);
    expect(items[1]!.flagged).toBe(false);
  });

  it("never shows a stale story or an evergreen explainer as live", () => {
    const items = liveTicker(
      [story("yesterday", 20), story("nobel", 1, [5], "eureka")],
      new Set(),
      NOW,
    );
    expect(items).toEqual([]);
  });

  it("is capped", () => {
    const ranked = Array.from({ length: 20 }, (_, i) => story(`s${i}`, i * 0.2));
    expect(liveTicker(ranked, new Set(), NOW)).toHaveLength(LIVE_TICKER_SIZE);
  });

  it("v3 L3: with trustV3 a story shown above the fold, a shared report or a repeated headline appears once", () => {
    const ranked = [
      story("wall-street-lead", 1, [1]),
      story("fed-a", 1.5, [2]),
      story("fed-b", 2, [2, 3]),
      { ...story("rbi-a", 2.5, [4]), title: "RBI to hold VRR auction" },
      { ...story("rbi-b", 3, [5]), title: "RBI to hold VRR auction." },
      story("other", 3.5, [6]),
    ];
    const plain = liveTicker(ranked, new Set(), NOW).map((i) => i.cluster.slug);
    expect(plain).toHaveLength(6);
    const strict = liveTicker(ranked, new Set(), NOW, undefined, {
      exclude: new Set(["wall-street-lead"]),
    }).map((i) => i.cluster.slug);
    expect(strict).toEqual(["fed-a", "rbi-a", "other"]);
  });

  it("headlineKey ignores case and punctuation only", () => {
    expect(headlineKey("RBI to hold VRR auction.")).toBe(
      headlineKey("rbi to hold VRR auction"),
    );
    expect(headlineKey("RBI to hold VRR auction")).not.toBe(
      headlineKey("RBI issues guidance"),
    );
  });
});
