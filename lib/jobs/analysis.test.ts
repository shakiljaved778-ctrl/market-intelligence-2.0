import { describe, expect, it } from "vitest";
import { marketLabel, pickAnalysisStory } from "./analysis";
import type { DbWireRow } from "@/lib/db/queries/wire";

const NOW = Date.parse("2026-11-30T12:00:00Z");

function row(over: Partial<DbWireRow> & { slug: string }): DbWireRow {
  return {
    title: "Fed cuts interest rates as inflation cools",
    tickers: [],
    topics: ["monetary_policy"],
    entities: [],
    sourceIds: ["a", "b"],
    sourceCount: 2,
    eventTime: new Date(NOW - 2 * 3_600_000).toISOString(),
    importanceScore: 0.5,
    articleIds: [1, 2],
    primaryId: 1,
    primarySourceId: null,
    primaryDek: "The central bank lowered its policy rate.",
    brief: null,
    imageUrl: null,
    imageCredit: null,
    gallery: [],
    members: [
      {
        headline: "Fed cuts rates",
        sourceName: "Reuters",
        url: "u1",
        publishedAt: "2026-11-30T09:00:00Z",
        dek: "Rate lowered.",
      },
      {
        headline: "Fed lowers rates",
        sourceName: "AP",
        url: "u2",
        publishedAt: "2026-11-30T09:30:00Z",
        dek: "Vote was split.",
      },
    ],
    ...over,
  };
}

const opts = { now: NOW, analysed: new Set<string>(), lastLens: null };

describe("analysis story picker", () => {
  it("takes a fresh two-source financial story with the Gulf lens", () => {
    const p = pickAnalysisStory([row({ slug: "fed" })], opts);
    expect(p?.row.slug).toBe("fed");
    expect(p?.lens).toBe("gulf");
    expect(p?.reports).toHaveLength(2);
  });

  it("prefers two sources with summaries; one is a fallback; headline-only never counts", () => {
    const single = row({
      slug: "one",
      importanceScore: 0.9,
      members: [
        {
          headline: "Fed cuts rates",
          sourceName: "Reuters",
          url: "u",
          publishedAt: "2026-11-30T09:00:00Z",
          dek: "x",
        },
      ],
    });
    const headlineOnly = row({
      slug: "prn",
      members: [
        {
          headline: "Deal",
          sourceName: "PR Newswire",
          url: "u",
          publishedAt: "2026-11-30T09:00:00Z",
          dek: null,
        },
      ],
    });
    expect(
      pickAnalysisStory([single, row({ slug: "multi", importanceScore: 0.1 })], opts)
        ?.row.slug,
    ).toBe("multi");
    expect(pickAnalysisStory([single, headlineOnly], opts)?.row.slug).toBe("one");
    expect(pickAnalysisStory([headlineOnly], opts)).toBeNull();
  });

  it("skips stale, already-analysed and excluded stories", () => {
    const stale = row({
      slug: "old",
      eventTime: new Date(NOW - 30 * 3_600_000).toISOString(),
    });
    const done = row({ slug: "done" });
    const excluded = row({
      slug: "qcb",
      title: "Qatar Central Bank keeps rates unchanged",
    });
    expect(
      pickAnalysisStory([stale, done, excluded], {
        ...opts,
        analysed: new Set(["done"]),
      }),
    ).toBeNull();
  });

  it("alternates the lens with the previous piece", () => {
    const global = row({ slug: "g", importanceScore: 0.9 });
    const gulf = row({
      slug: "q",
      title: "Saudi Aramco raises bond as Riyadh rates rise",
      importanceScore: 0.4,
    });
    expect(
      pickAnalysisStory([global, gulf], { ...opts, lastLens: "gulf" })?.row.slug,
    ).toBe("q");
    expect(
      pickAnalysisStory([global, gulf], { ...opts, lastLens: "global" })?.row.slug,
    ).toBe("g");
  });
});

describe("market labels for the model", () => {
  it("spells out what an FX move means", () => {
    expect(
      marketLabel({ label: "USD/INR", via: null, changePct: -0.74, latency: "daily" }),
    ).toContain("one US dollar buys fewer rupees");
    expect(
      marketLabel({ label: "EUR/USD", via: null, changePct: 0.2, latency: "daily" }),
    ).toContain("one euro buys more US dollar");
  });

  it("marks oil as a daily spot price", () => {
    expect(
      marketLabel({
        label: "Brent crude",
        via: "per barrel",
        changePct: 0.66,
        latency: "daily",
      }),
    ).toBe("Brent crude (per barrel) — daily spot price (not futures)");
  });
});
