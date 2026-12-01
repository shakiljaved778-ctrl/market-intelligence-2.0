import { describe, expect, it } from "vitest";
import { connectTheDots, storyImpact } from "./impact";
import type { ImportanceBreakdown } from "@/lib/curation/rank";
import type { WireCluster } from "./read";

const NOW = Date.parse("2026-11-30T12:00:00Z");
const b = (points: number[], move = 0, primary = 0): ImportanceBreakdown => ({
  factors: [
    { id: "sources", score: 0.5, weight: 0.4, points: points[0] ?? 0 },
    { id: "tier", score: 0.7, weight: 0.2, points: points[1] ?? 0 },
    { id: "market", score: 0, weight: 0.25, points: points[2] ?? 0 },
    { id: "primary", score: primary, weight: 0.15, points: points[3] ?? 0 },
  ],
  maxMovePct: move,
  recency: 1,
  total: 0,
});

describe("story impact", () => {
  it("grades from coverage, tier and market move", () => {
    expect(storyImpact(b([12.6, 11]), 1).level).toBe("Low");
    expect(storyImpact(b([25, 14]), 3).level).toBe("Medium");
    expect(storyImpact(b([30, 14, 5]), 5).level).toBe("Medium");
    expect(storyImpact(b([33, 14, 15], 0, 1), 5).level).toBe("High");
    expect(storyImpact(b([12, 11], 3.4), 1, -3.4).level).toBe("High");
  });

  it("explains itself in one line from the inputs", () => {
    const r = storyImpact(b([12, 11, 0, 15], 3.4, 1), 2, -3.4);
    expect(r.reason).toBe(
      "Reported by 2 sources, including a regulator or primary source, largest instrument move −3.4%",
    );
  });
});

const c = (over: Partial<WireCluster>): WireCluster =>
  ({
    slug: "x",
    title: "t",
    dek: null,
    section: "markets",
    region: "GLOBAL",
    tickers: [],
    entities: [],
    topics: [],
    importanceScore: 0.5,
    eventTime: new Date(NOW - 3_600_000).toISOString(),
    ...over,
  }) as WireCluster;

describe("connect the dots", () => {
  const story = c({
    slug: "fed",
    entities: ["Federal Reserve", "Qatar"],
    topics: ["monetary_policy"],
    tickers: ["JPM"],
  });

  it("links stories that share specific entities or instruments", () => {
    const dots = connectTheDots(
      story,
      [
        c({ slug: "banks", tickers: ["JPM"] }),
        c({ slug: "ecb", entities: ["Federal Reserve"], topics: ["monetary_policy"] }),
        c({ slug: "qatar-only", entities: ["Qatar"] }),
        c({ slug: "topic-only", topics: ["monetary_policy"] }),
      ],
      NOW,
    );
    expect(dots.map((d) => d.cluster.slug).sort()).toEqual(["banks", "ecb"]);
    expect(dots.find((d) => d.cluster.slug === "ecb")!.shared).toContain(
      "Federal Reserve",
    );
  });

  it("ignores old stories and itself", () => {
    const old = c({ slug: "old", tickers: ["JPM"], eventTime: "2026-11-20T00:00:00Z" });
    expect(connectTheDots(story, [story, old], NOW)).toEqual([]);
  });
});
