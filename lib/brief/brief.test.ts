import { describe, expect, it } from "vitest";
import type { BriefFacts } from "./facts";
import { buildFiveThings, editionBoundary } from "./five-things";
import { extractiveBrief, parseBrief } from "./mizaan-brief";
import { allowedNumbers, briefProblems, type MizaanBriefBody } from "./validate";
import type { RankedStory } from "@/lib/ranking/rankStories";

const facts: BriefFacts = {
  slug: "fed-cuts",
  title: "Fed cuts rates by 25 basis points to 3.75%",
  eventTime: "2026-12-10T19:00:00Z",
  region: "intl",
  sources: [
    {
      name: "Reuters",
      url: "https://example.com/a",
      headline: "Fed cuts rates by 25 basis points to 3.75%",
      dek: "The Federal Reserve lowered its target range to 3.50%-3.75% and signalled two more cuts in 2027.",
      publishedAt: "2026-12-10T19:05:00Z",
    },
  ],
  markets: [
    {
      symbol: "SPY",
      priceUsd: 612.4,
      changePct: 1.27,
      provider: "finnhub",
      asOf: "2026-12-10T21:00:00Z",
    },
  ],
};

const good: MizaanBriefBody = {
  whatHappened:
    "The Federal Reserve cut its policy rate by 25 basis points, setting the target range at 3.50%-3.75%, and signalled two further cuts in 2027.",
  whyItMatters: [
    "Lower US rates ease borrowing costs and tend to support equity valuations.",
    "Gulf currencies pegged to the dollar usually see local rates follow the Fed.",
  ],
  keyNumbers: [
    { label: "Cut", value: "25 bp" },
    { label: "Target range", value: "3.50%-3.75%" },
    { label: "S&P 500 fund (SPY)", value: "▲ +1.3%" },
  ],
  watchNext: "The Federal Reserve signalled two more cuts in 2027.",
};

describe("Mizaan Brief accuracy rules", () => {
  it("accepts a brief whose every number is in the facts (market moves to one decimal)", () => {
    expect(allowedNumbers(facts).has("1.3")).toBe(true);
    expect(briefProblems(good, facts)).toEqual([]);
  });

  it("rejects an invented number", () => {
    const bad = {
      ...good,
      keyNumbers: [...good.keyNumbers, { label: "Jobs", value: "150,000" }],
    };
    expect(briefProblems(bad, facts).join()).toMatch(
      /numbers not in the facts: 150000/,
    );
  });

  it("rejects advice, hype and unattributed voices", () => {
    const advice = {
      ...good,
      whyItMatters: ["Investors should buy bank shares now.", good.whyItMatters[1]!],
    };
    expect(briefProblems(advice, facts).join()).toMatch(/advice/);
    const hype = { ...good, whatHappened: `${good.whatHappened} A historic move.` };
    expect(briefProblems(hype, facts).join()).toMatch(/hype/);
    const voices = {
      ...good,
      whatHappened: `${good.whatHappened} Analysts said it was expected.`,
    };
    expect(briefProblems(voices, facts).join()).toMatch(/unattributed/);
  });

  it("rejects invented detail that carries no number", () => {
    const padded = {
      ...good,
      whatHappened: `${good.whatHappened} The gathering also featured discussions on regulatory frameworks, technology adoption and talent development.`,
    };
    expect(briefProblems(padded, facts).join()).toMatch(
      /not in the facts: "The gathering/,
    );
  });

  it("news verbs are not advice: 'to buy a stake' passes", () => {
    const deal = { ...good, whatHappened: `${good.whatHappened} The Fed held talks.` };
    expect(briefProblems(deal, facts).join()).not.toMatch(/advice/);
  });

  it("parses the JSON reply, tolerating fences and bullet marks", () => {
    const b = parseBrief(
      '```json\n{"whatHappened":"The Fed cut rates by 25 basis points.","whyItMatters":["- one","• two"],"keyNumbers":[{"label":"Cut","value":"25 bp"}],"watchNext":null}\n```',
    );
    expect(b?.whyItMatters).toEqual(["one", "two"]);
    expect(b?.watchNext).toBeNull();
    expect(parseBrief("not json")).toBeNull();
  });

  it("the extractive fallback uses only the report's own headline and summary", () => {
    const e = extractiveBrief(facts, ["numbers not in the facts: 9"]);
    expect(e.kind).toBe("extractive");
    expect(e.whatHappened).toContain("Fed cuts rates by 25 basis points");
    expect(e.whyItMatters).toEqual([]);
    expect(e.keyNumbers).toEqual([{ label: "SPY", value: "▲ +1.27%" }]);
    expect(e.sources[0]?.name).toBe("Reuters");
  });
});

describe("5 Things to Know", () => {
  const s = (slug: string, pool: "intl" | "me") =>
    ({
      cluster: { slug, title: `Story ${slug}` },
      pool,
      eventWeight: 30,
    }) as unknown as RankedStory;

  it("three International lines first, then two GCC", () => {
    const list = buildFiveThings(
      [
        s("a", "me"),
        s("b", "intl"),
        s("c", "intl"),
        s("d", "me"),
        s("e", "intl"),
        s("f", "intl"),
        s("g", "me"),
      ],
      new Map(),
      Date.parse("2026-12-15T05:00:00Z"),
    );
    expect(list.items.map((i) => i.pool)).toEqual(["intl", "intl", "intl", "me", "me"]);
    expect(list.items.map((i) => i.slug)).toEqual(["b", "c", "e", "a", "d"]);
  });

  it("editions at 07:00 and 16:30 Doha (04:00 and 13:30 UTC)", () => {
    expect(
      new Date(editionBoundary(Date.parse("2026-12-15T05:00:00Z")).at).toISOString(),
    ).toBe("2026-12-15T04:00:00.000Z");
    expect(editionBoundary(Date.parse("2026-12-15T14:00:00Z")).label).toBe("US open");
    expect(
      new Date(editionBoundary(Date.parse("2026-12-15T02:00:00Z")).at).toISOString(),
    ).toBe("2026-12-14T13:30:00.000Z");
  });
});
