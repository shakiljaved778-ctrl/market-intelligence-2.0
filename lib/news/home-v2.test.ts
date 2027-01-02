import { describe, expect, it } from "vitest";
import { buildHomeV2, TOP_COUNT } from "./home-v2";
import { mixFor } from "./region-pref";
import type { WireCluster } from "./read";

const NOW = Date.parse("2026-11-30T12:00:00Z");
let n = 0;
const s = (over: Partial<WireCluster>, hoursAgo = 1): WireCluster =>
  ({
    slug: `s${++n}`,
    title: `Story ${n}`,
    dek: null,
    section: "markets",
    region: "GLOBAL",
    tickers: [],
    topics: [],
    entities: [],
    sourceCount: 1,
    importanceScore: 1 / n,
    eventTime: new Date(NOW - hoursAgo * 3_600_000).toISOString(),
    ...over,
  }) as WireCluster;

describe("homepage v2", () => {
  const wire = [
    ...Array.from({ length: 6 }, () => s({})),
    ...Array.from({ length: 4 }, () => s({ region: "QA" })),
    s({ region: "AE" }),
    s({ region: "SA" }),
    s({ region: "KW" }),
    s({ section: "economy", topics: ["inflation"] }),
    s({ section: "privateequity" }, 100),
    s({ section: "sports", topics: ["sports_business"] }),
    s({ section: "sports" }),
    s({}, 40), // too old for top slots and rails
    s({ section: "eureka" }),
  ];
  const home = buildHomeV2(wire, { now: NOW });

  it("fills the lead and four top stories under the mix", () => {
    expect(home.lead).not.toBeNull();
    expect(home.top).toHaveLength(TOP_COUNT);
    const buckets = [home.lead!, ...home.top].map((c) => home.bucketOf.get(c));
    expect(buckets).toContain("global");
    expect(buckets.some((b) => b !== "global")).toBe(true);
  });

  it("shows every story once across the page", () => {
    const all = [
      ...home.wallStreet.map((p) => p.cluster),
      home.lead!,
      ...home.top,
      ...home.regions.flatMap((r) => r.stories),
      ...home.sectors.flatMap((r) => r.stories),
      ...home.deals.flatMap((r) => r.stories),
      ...home.sports,
      ...home.trending,
    ].map((c) => c.slug);
    expect(new Set(all).size).toBe(all.length);
  });

  it("never shows a story older than the homepage window in rails or top slots", () => {
    const old = wire.find(
      (c) => c.eventTime === new Date(NOW - 40 * 3_600_000).toISOString(),
    )!;
    const shown = [home.lead, ...home.top, ...home.regions.flatMap((r) => r.stories)];
    expect(shown.map((c) => c?.slug)).not.toContain(old.slug);
  });

  it("deal rails keep their section window; sports puts the business of sport first", () => {
    expect(home.deals.map((d) => d.rail.id)).toContain("privateequity");
    expect(home.sports[0]?.topics).toContain("sports_business");
  });

  it("an editor's pick keeps the lead", () => {
    const pick = s({ region: "QA" }, 2);
    const h = buildHomeV2([...wire, pick], {
      now: NOW,
      featured: { cluster: pick, label: "Editor's pick" },
    });
    expect(h.lead?.slug).toBe(pick.slug);
    expect(h.leadLabel).toBe("Editor's pick");
    expect(h.top).toHaveLength(TOP_COUNT);
  });

  it("omits empty rails rather than padding them", () => {
    expect(home.regions.every((r) => r.stories.length > 0)).toBe(true);
  });

  it("Wall Street stories come first, outside the mix, and are not repeated below", () => {
    const fed = s({
      sourceIds: ["fed-press"],
      title: "Federal Reserve issues FOMC statement",
      importanceScore: 0.01,
    });
    const earnings = s({
      title: "Nvidia quarterly results",
      topics: ["earnings"],
      tickers: ["NVDA"],
      importanceScore: 0.02,
    });
    const h = buildHomeV2([...wire, fed, earnings], { now: NOW });
    expect(h.wallStreet.map((p) => p.cluster.slug)).toEqual([earnings.slug, fed.slug]);
    expect(h.wallStreet.map((p) => p.kind)).toEqual(["earnings", "fed"]);
    const below = [h.lead, ...h.top, ...h.trending].map((c) => c?.slug);
    expect(below).not.toContain(fed.slug);
    expect(below).not.toContain(earnings.slug);
    // The mix still fills the top stories from what is left.
    expect(h.top).toHaveLength(TOP_COUNT);
  });
});

describe("homepage v2 with contentV3 (v3 L4, L7)", () => {
  it("sport stays out of the mixed top stories and the region rails; energy needs the headline", async () => {
    const { vi } = await import("vitest");
    vi.stubEnv("NEXT_PUBLIC_FLAG_CONTENT_V3", "1");
    vi.resetModules();
    const { buildHomeV2: build } = await import("./home-v2");
    const wire = [
      ...Array.from({ length: 6 }, () => s({})),
      // Qatar sport ranked above Qatar finance.
      s({ section: "sports", region: "QA", title: "Al Sadd win the Emir Cup" }),
      s({ section: "sports", region: "QA", title: "Qatar to host basketball final" }),
      s({ region: "QA", title: "QNB profit rises in third quarter" }),
      s({
        section: "world",
        title: "Australia's 'cave dweller' MP refuses to leave",
        dek: "He opposes oil and gas approvals.",
      }),
      s({ title: "Brent crude falls on demand worries", topics: ["energy"] }),
    ];
    const home = build(wire, { now: NOW });
    const mixedAndRegions = [
      home.lead!,
      ...home.top,
      ...home.regions.flatMap((r) => r.stories),
    ];
    expect(mixedAndRegions.some((c) => c.section === "sports")).toBe(false);
    expect(home.sports.map((c) => c.title)).toContain("Al Sadd win the Emir Cup");
    const energy = home.sectors.find((r) => r.rail.id === "energy")?.stories ?? [];
    expect(energy.map((c) => c.title)).not.toContain(
      "Australia's 'cave dweller' MP refuses to leave",
    );
    vi.unstubAllEnvs();
    vi.resetModules();
  });
});

describe("homepage region switcher (v3 Phase 6 B2)", () => {
  // Plenty of fresh Global and Qatar stories, Global ranked first.
  const wire = [
    ...Array.from({ length: 8 }, () => s({})),
    ...Array.from({ length: 6 }, () => s({ region: "QA" })),
    ...Array.from({ length: 8 }, () => s({ region: "AE" })),
  ];
  const slots = (h: ReturnType<typeof buildHomeV2>) =>
    [h.lead!, ...h.top].map((c) => h.bucketOf.get(c));

  it("Qatar puts more Qatar stories in the top slots than the standard mix", () => {
    const standard = buildHomeV2(wire, { now: NOW });
    const qatar = buildHomeV2(wire, {
      now: NOW,
      config: mixFor("qatar"),
      regionPref: "qatar",
    });
    const count = (b: (string | undefined)[]) => b.filter((x) => x === "qatar").length;
    expect(count(slots(qatar))).toBeGreaterThan(count(slots(standard)));
  });

  it("puts the chosen region's rail first", () => {
    const uae = buildHomeV2(wire, {
      now: NOW,
      config: mixFor("uae"),
      regionPref: "uae",
    });
    expect(uae.regions[0]?.rail.bucket).toBe("uae");
  });

  it("Global is exactly the standard homepage", () => {
    const a = buildHomeV2(wire, { now: NOW });
    const b = buildHomeV2(wire, {
      now: NOW,
      config: mixFor("global"),
      regionPref: "global",
    });
    expect([b.lead, ...b.top].map((c) => c?.slug)).toEqual(
      [a.lead, ...a.top].map((c) => c?.slug),
    );
    expect(b.regions.map((r) => r.rail.id)).toEqual(a.regions.map((r) => r.rail.id));
  });
});

describe("Top stories fill (m2 5.2, owner decision 10 Dec 2026)", () => {
  const wire = [
    ...Array.from({ length: 6 }, () => s({})),
    s({ section: "economy" }),
    s({ section: "sports" }),
    s({ section: "science" }),
  ];

  it("fills the block with the next-highest financial stories when none pass the gate", async () => {
    const { vi } = await import("vitest");
    vi.stubEnv("NEXT_PUBLIC_FLAG_M2_WS2", "1");
    try {
      const h = buildHomeV2(wire, { now: NOW });
      expect(h.lead).not.toBeNull();
      expect(h.top).toHaveLength(TOP_COUNT);
      // Single-source stories with no move score far below the gate: all fill.
      for (const c of h.top) {
        expect(h.topFill.has(c.slug)).toBe(true);
        expect(["sports", "science"]).not.toContain(c.section);
        expect(c.slug).not.toBe(h.lead!.slug);
      }
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("marks nothing as fill with the flag off", () => {
    expect(buildHomeV2(wire, { now: NOW }).topFill.size).toBe(0);
  });
});

describe("financial lead rule on the homepage (owner, 2026-12-17)", () => {
  const routine = [
    ...Array.from({ length: 5 }, (_, i) =>
      s({
        title: `Money Market Operations as on December ${10 + i}`,
        importanceScore: 9,
      }),
    ),
    ...Array.from({ length: 3 }, () => s({ region: "QA", importanceScore: 9 })),
  ];
  const ipo = s({
    title: "Anthropic prices IPO on Nasdaq in record AI listing",
    sourceCount: 4,
    importanceScore: 0.1,
  });
  const deal = s({
    title: "JPMorgan agrees to buy fintech lender for $2.4 billion",
    importanceScore: 0.1,
  });
  const gulfIpo = s({
    title: "Saudi Aramco unit prices $3 billion IPO on Tadawul",
    region: "SA",
    importanceScore: 0.1,
  });

  it("opens the page with the global IPO and deal, labelled, then the usual mix", async () => {
    const { vi } = await import("vitest");
    vi.stubEnv("NEXT_PUBLIC_FLAG_FINANCIAL_LEAD", "1");
    try {
      const h = buildHomeV2([...routine, ipo, deal, gulfIpo], { now: NOW });
      expect(h.lead?.slug).toBe(ipo.slug);
      expect(h.leadLabel).toBe("Global · IPO");
      expect(h.top[0]?.slug).toBe(deal.slug);
      expect(h.leadLabels.get(deal.slug)).toBe("Global · Deal");
      // The Gulf IPO is never a lead pick; it stays in the regular mix.
      expect(h.leadLabels.has(gulfIpo.slug)).toBe(false);
      expect(h.top).toHaveLength(TOP_COUNT);
      // Lead stories are not repeated in the Wall Street block.
      expect(h.wallStreet.map((p) => p.cluster.slug)).not.toContain(ipo.slug);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("leaves the page unchanged with the switch off", () => {
    const h = buildHomeV2([...routine, ipo, deal, gulfIpo], { now: NOW });
    expect(h.leadLabels.size).toBe(0);
  });
});

describe("RBI and SEC notices stay out of Top stories (owner, 2026-12-17)", () => {
  const notice = (title: string, sourceIds: string[], importanceScore = 50) =>
    s({ title, sourceIds, importanceScore, sourceCount: sourceIds.length });
  const rbi = notice("RBI directs Valsad Sahakari Bank Ltd. to extend period", [
    "rbi-press",
  ]);
  const sec = notice("SEC charges adviser with misleading investors", ["sec-press"]);
  const secStatement = notice("Statement on the 2027 PCAOB budget", ["sec-statements"]);
  const boeTranscript = notice(
    "Transcript of the Governor's pooled broadcast interview given on 17 December",
    ["boe-news"],
  );
  const covered = notice(
    "SEC approves new market-structure rule",
    ["sec-press", "conversation-us-business"],
    40,
  );
  const ordinary = Array.from({ length: 8 }, () => s({ importanceScore: 0.01 }));

  it("never uses a notice-only story as the lead or a Top stories card", async () => {
    const { vi } = await import("vitest");
    for (const env of [{}, { NEXT_PUBLIC_FLAG_M2_WS2: "1" }]) {
      for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
      try {
        const h = buildHomeV2(
          [rbi, sec, secStatement, boeTranscript, covered, ...ordinary],
          {
            now: NOW,
          },
        );
        const shown = [h.lead, ...h.top].map((c) => c?.slug);
        for (const n of [rbi, sec, secStatement, boeTranscript])
          expect(shown).not.toContain(n.slug);
        // A notice that another source also reports is real news: it may lead.
        expect(shown).toContain(covered.slug);
      } finally {
        vi.unstubAllEnvs();
      }
    }
  });
});

describe("routine notices on the homepage (owner, 2026-12-18)", () => {
  const routine = [
    s({
      title: "Fed takes action against former Heritage State Bank employee",
      importanceScore: 9,
    }),
    s({
      title: "SEC publishes updated US capital markets statistics",
      importanceScore: 9,
    }),
    s({
      title: "Treasury Bills auction results announced",
      region: "QA",
      importanceScore: 9,
    }),
  ];
  const news = [
    ...Array.from({ length: 8 }, () => s({})),
    ...Array.from({ length: 4 }, () => s({ region: "QA" })),
    s({ region: "AE" }),
  ];
  const home = buildHomeV2([...routine, ...news], { now: NOW });
  const ids = new Set(routine.map((c) => c.slug));

  it("keeps them out of Top stories, the lead and the GCC and Global desks", () => {
    const shown = [
      home.lead,
      ...home.top,
      ...home.regions.flatMap((r) => [...r.stories, ...(r.fill ?? [])]),
      ...home.sectors.flatMap((r) => r.stories),
    ].filter(Boolean) as WireCluster[];
    expect(shown.length).toBeGreaterThan(0);
    expect(shown.some((c) => ids.has(c.slug))).toBe(false);
  });
});

describe("global first on a quiet weekend (owner, 2026-12-20)", () => {
  it("opens Top stories with global stories, then the rest by importance", async () => {
    const { vi } = await import("vitest");
    vi.stubEnv("NEXT_PUBLIC_FLAG_FINANCIAL_LEAD", "1");
    try {
      const gulf = [
        s(
          {
            title: "AM Best affirms Alkhaleej Takaful rating",
            region: "QA",
            section: "economy",
            importanceScore: 0.3,
          },
          2,
        ),
        s(
          {
            title: "IMF projects Qatar economy to grow 18.8%",
            region: "QA",
            section: "economy",
            importanceScore: 0.9,
          },
          2,
        ),
        s(
          {
            title: "Qatar investment conference to return in March",
            region: "QA",
            section: "economy",
            importanceScore: 0.5,
          },
          1,
        ),
        s(
          {
            title: "QSE index closes 0.37% higher",
            region: "QA",
            importanceScore: 0.6,
          },
          3,
        ),
      ];
      // Weekend: the global stories are 40-60 hours old.
      const global = [
        s(
          { title: "Wall Street ends week higher on tech rally", importanceScore: 0.4 },
          40,
        ),
        s(
          {
            title: "Oil prices rise more than 4 percent at settlement",
            importanceScore: 0.2,
          },
          60,
        ),
      ];
      const h = buildHomeV2([...gulf, ...global], { now: NOW });
      const order = [h.lead!, ...h.top].map((c) => c.title);
      expect(order.slice(0, 2).sort()).toEqual(global.map((c) => c.title).sort());
      expect(h.leadLabel).toMatch(/^Global/);
      expect(order.length).toBeGreaterThan(2);
    } finally {
      vi.unstubAllEnvs();
    }
  });
});

describe("front-page gate on the homepage (upgrade brief, 2 Jan 2027)", () => {
  it("leads with international market news, keeps the 1 Jan filler out, one Gulf story", async () => {
    const { vi } = await import("vitest");
    vi.stubEnv("NEXT_PUBLIC_FLAG_FRONT_PAGE_GATE", "1");
    vi.stubEnv("NEXT_PUBLIC_FLAG_FINANCIAL_LEAD", "1");
    try {
      const two = ["qna-economy-international", "bbc-business"];
      const wire = [
        s({
          title: "RxWellness acquires Olympia, adds four clinics",
          sourceIds: ["prnewswire-mergers"],
          section: "ma",
          importanceScore: 0.2,
        }),
        s({
          title: "New car sales in France rise 6.55% in 2026",
          sourceIds: ["qna-economy-international"],
          section: "economy",
          importanceScore: 0.19,
        }),
        s({
          title: "Qatar welcomes 3.9 million visitors in 2026",
          region: "QA",
          sourceIds: ["qna-economy-local"],
          section: "economy",
          importanceScore: 0.2,
        }),
        s(
          {
            title: "US stocks end 2026 with weak final session",
            sourceIds: two,
            sourceCount: 2,
            importanceScore: 0.1,
          },
          10,
        ),
        s(
          {
            title: "Oil and Treasury yields jump on Iran strike fears",
            sourceIds: two,
            sourceCount: 2,
            importanceScore: 0.1,
          },
          6,
        ),
        s(
          {
            title: "Aramco signs $11 billion gas deal with partners",
            region: "SA",
            sourceIds: ["qna-economy-international", "saudi-gazette-business"],
            sourceCount: 2,
            importanceScore: 0.1,
          },
          4,
        ),
      ];
      const home = buildHomeV2(wire, {
        now: NOW,
        sourceKinds: { "qna-economy-international": "wire", "bbc-business": "outlet" },
      });
      const top = [home.lead, ...home.top].filter(Boolean).map((c) => c!.title);
      expect(home.lead?.region).toBe("GLOBAL");
      expect(top).toEqual(
        expect.arrayContaining([
          "US stocks end 2026 with weak final session",
          "Oil and Treasury yields jump on Iran strike fears",
          "Aramco signs $11 billion gas deal with partners",
        ]),
      );
      expect(top).not.toContain("RxWellness acquires Olympia, adds four clinics");
      expect(top).not.toContain("New car sales in France rise 6.55% in 2026");
      expect(top).not.toContain("Qatar welcomes 3.9 million visitors in 2026");
      // Fewer stories rather than filler; nothing repeated on the page.
      expect(top).toHaveLength(3);
      const everywhere = [
        ...top,
        ...home.wallStreet.map((p) => p.cluster.title),
        ...home.regions.flatMap((r) => r.stories.map((c) => c.title)),
        ...home.sectors.flatMap((r) => r.stories.map((c) => c.title)),
      ];
      expect(new Set(everywhere).size).toBe(everywhere.length);
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
