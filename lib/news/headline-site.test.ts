import { afterEach, describe, expect, it, vi } from "vitest";
import { withinHeadlineLimit } from "./headline";

/**
 * Site-wide guard for the headline rule (owner, 2026-12-01): every story the
 * wire serves — and so every card, rail, feed, page and email built from it —
 * has a headline within the limit and no summary line repeating it.
 */
const FED =
  "Federal Reserve Board finalizes rule that will allow U.S. banks and credit unions to use intermediaries to transfer funds through the FedNow® Service, the Federal Reserve’s instant payments infrastructure";

const LONG =
  "Agencies announce dollar thresholds for applicability of truth in lending and consumer leasing rules for consumer credit and lease transactions";

function row(over: Record<string, unknown>) {
  return {
    tickers: [],
    topics: [],
    entities: [],
    sourceIds: ["fed-press"],
    sourceCount: 3,
    eventTime: new Date(Date.now() - 3_600_000).toISOString(),
    importanceScore: 1,
    articleIds: [9100],
    primaryId: 9100,
    primarySourceId: "fed-press",
    brief: { md: "## What happened\nThe Board finalized a rule.", model: "groq" },
    imageUrl: null,
    imageCredit: null,
    members: [
      {
        articleId: 9100,
        headline: FED,
        sourceName: "U.S. Federal Reserve",
        url: "https://www.federalreserve.gov/x",
        publishedAt: new Date(Date.now() - 3_600_000).toISOString(),
        dek: FED,
      },
    ],
    ...over,
  };
}

describe("headline rule, site-wide", () => {
  afterEach(() => {
    vi.resetModules();
    vi.doUnmock("@/lib/db/client");
    vi.doUnmock("@/lib/db/queries/wire");
    vi.unstubAllEnvs();
  });

  it("a long source headline is served short, with its checked AI form when stored", async () => {
    vi.resetModules();
    vi.doMock("@/lib/db/client", () => ({
      isDbConfigured: () => true,
      getDb: () => null,
    }));
    vi.doMock("@/lib/db/queries/wire", () => ({
      dbReadWireBySlug: async () => null,
      dbReadWire: async () => [
        row({
          slug: "fednow-ai",
          title: FED,
          primaryDek: FED,
          shortTitle: "Fed lets banks use intermediaries for FedNow payments",
          shortTitleFor: FED,
        }),
        row({
          slug: "fednow-trim",
          title: LONG,
          primaryDek: LONG,
          articleIds: [9101],
          primaryId: 9101,
        }),
      ],
    }));
    const { readWire } = await import("./read");
    const all = await readWire();
    const ai = all.find((c) => c.slug === "fednow-ai")!;
    expect(ai.title).toBe("Fed lets banks use intermediaries for FedNow payments");
    expect(ai.sourceTitle).toContain("FedNow");
    // The feed sent the title as the summary: it is not shown under the headline.
    expect(ai.dek).toBeNull();
    const trimmed = all.find((c) => c.slug === "fednow-trim")!;
    expect(withinHeadlineLimit(trimmed.title)).toBe(true);
    for (const c of all) expect(withinHeadlineLimit(c.title), c.title).toBe(true);
  });

  it("every story in the demo wire meets the rule", async () => {
    vi.resetModules();
    vi.stubEnv("DEMO_MODE", "1");
    const { readWire } = await import("./read");
    const all = await readWire();
    expect(all.length).toBeGreaterThan(0);
    for (const c of all) expect(withinHeadlineLimit(c.title), c.title).toBe(true);
  });
});
