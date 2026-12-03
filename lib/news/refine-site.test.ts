import { afterEach, describe, expect, it, vi } from "vitest";

/** v3 L4 at read time: the stored topic union is replaced only with contentV3 on. */
function row(over: Record<string, unknown>) {
  return {
    slug: "sec-ms",
    title:
      "SEC Charges Morgan Stanley Entities With Security-Based Swap Reporting Violations",
    primaryDek:
      "The SEC today announced settled charges against two Morgan Stanley entities.",
    tickers: ["MS"],
    // Union stored by the cluster job: the grouped 8-K brought "earnings".
    topics: ["regulation", "earnings"],
    entities: [],
    sourceIds: ["sec-press", "sec-8k"],
    sourceCount: 2,
    eventTime: new Date(Date.now() - 3_600_000).toISOString(),
    importanceScore: 40,
    articleIds: [9200, 9201],
    primaryId: 9200,
    primarySourceId: "sec-press",
    brief: {
      md: "## What happened\nThe SEC announced settled charges.",
      model: "groq",
    },
    imageUrl: null,
    imageCredit: null,
    members: [
      {
        headline:
          "SEC Charges Morgan Stanley Entities With Security-Based Swap Reporting Violations",
        sourceName: "SEC",
        url: "https://www.sec.gov/x",
        publishedAt: new Date(Date.now() - 3_600_000).toISOString(),
        dek: "The SEC today announced settled charges.",
      },
    ],
    ...over,
  };
}

async function load(on: boolean) {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_FLAG_CONTENT_V3", on ? "1" : "");
  vi.doMock("@/lib/db/client", () => ({
    isDbConfigured: () => true,
    getDb: () => null,
  }));
  vi.doMock("@/lib/db/queries/wire", () => ({
    dbReadWireBySlug: async () => null,
    dbReadWire: async () => [row({})],
  }));
  const { readWire } = await import("./read");
  return (await readWire()).find((c) => c.slug === "sec-ms");
}

describe("refined topics on the wire (v3 L4)", () => {
  afterEach(() => {
    vi.doUnmock("@/lib/db/client");
    vi.doUnmock("@/lib/db/queries/wire");
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("flag off: the stored union stands", async () => {
    expect((await load(false))?.topics).toContain("earnings");
  });

  it("flag on: an enforcement notice is regulation, not earnings", async () => {
    const c = await load(true);
    expect(c?.topics).toContain("regulation");
    expect(c?.topics).not.toContain("earnings");
  });
});
