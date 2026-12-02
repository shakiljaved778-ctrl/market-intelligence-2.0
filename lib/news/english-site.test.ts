import { afterEach, describe, expect, it, vi } from "vitest";

/** English only, site-wide (owner decision, 2026-12-02). */
function row(slug: string, title: string, id: number) {
  return {
    slug,
    title,
    tickers: [],
    topics: ["mergers"],
    entities: [],
    sourceIds: ["prnewswire-mergers"],
    sourceCount: 1,
    eventTime: new Date(Date.now() - 3_600_000).toISOString(),
    importanceScore: 1,
    articleIds: [id],
    primaryId: id,
    primarySourceId: "prnewswire-mergers",
    primaryDek: null,
    brief: { md: "## What happened\nA company launched.", model: "groq" },
    imageUrl: null,
    imageCredit: null,
    members: [
      {
        articleId: id,
        headline: title,
        sourceName: "PR Newswire",
        url: `https://www.prnewswire.com/${slug}`,
        publishedAt: new Date(Date.now() - 3_600_000).toISOString(),
        dek: null,
      },
    ],
  };
}

describe("English only, site-wide", () => {
  afterEach(() => {
    vi.resetModules();
    vi.doUnmock("@/lib/db/client");
    vi.doUnmock("@/lib/db/queries/wire");
  });

  it("serves the English release and hides its translated copies everywhere", async () => {
    vi.resetModules();
    vi.doMock("@/lib/db/client", () => ({
      isDbConfigured: () => true,
      getDb: () => null,
    }));
    vi.doMock("@/lib/db/queries/wire", () => ({
      dbReadWireBySlug: async (slug: string) =>
        slug === "silnexa-ru"
          ? row(
              "silnexa-ru",
              "Silnexa Medical запускает независимую биохирургическую компанию",
              9202,
            )
          : null,
      dbReadWire: async () => [
        row(
          "silnexa-en",
          "Silnexa Medical launches as an independent biosurgery company",
          9201,
        ),
        row(
          "silnexa-ru",
          "Silnexa Medical запускает независимую биохирургическую компанию",
          9202,
        ),
        row(
          "vinfast-es",
          "VinFast anuncia la adquisición de una planta de fabricación en México",
          9203,
        ),
      ],
    }));
    const { readWire, readCluster } = await import("./read");
    const slugs = (await readWire()).map((c) => c.slug);
    expect(slugs).toContain("silnexa-en");
    expect(slugs).not.toContain("silnexa-ru");
    expect(slugs).not.toContain("vinfast-es");
    expect(await readCluster("silnexa-ru")).toBeNull();
  });
});
