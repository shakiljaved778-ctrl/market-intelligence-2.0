import { describe, expect, it } from "vitest";
import type { WireCluster } from "@/lib/news/read";
import {
  editorsPicks,
  hasSubstance,
  isAiEssay,
  isRoutine,
  liveWireAllowed,
  namedMoverStories,
  namesCompany,
  techDesk,
  techTier,
} from "./desks";

const NOW = Date.parse("2026-12-18T12:00:00Z");
let n = 0;
const s = (over: Partial<WireCluster>, hoursAgo = 1): WireCluster =>
  ({
    slug: `d${++n}`,
    title: `Story ${n}`,
    dek: null,
    section: "markets",
    region: "GLOBAL",
    tickers: [],
    topics: [],
    entities: [],
    articleIds: [n],
    sourceIds: ["src"],
    sourceCount: 1,
    importanceScore: 50,
    eventTime: new Date(NOW - hoursAgo * 3_600_000).toISOString(),
    ...over,
  }) as WireCluster;

describe("Live wire (6.1)", () => {
  it("keeps finance, deals, energy, crypto and technology; drops the rest (18 Dec findings)", () => {
    expect(liveWireAllowed(s({ section: "economy" }))).toBe(true);
    expect(liveWireAllowed(s({ section: "venture" }))).toBe(true);
    expect(
      liveWireAllowed(
        s({ section: "world", title: "Brent climbs as OPEC+ trims output" }),
      ),
    ).toBe(true);
    expect(
      liveWireAllowed(
        s({ section: "entertainment", title: "Australian novels shortlisted" }),
      ),
    ).toBe(false);
    expect(
      liveWireAllowed(
        s({ section: "science", title: "Early humans crossed the strait" }),
      ),
    ).toBe(false);
    expect(
      liveWireAllowed(s({ section: "general", title: "Internship programme opens" })),
    ).toBe(false);
  });
});

describe("story quality (6.4)", () => {
  it("needs a company, a figure, a policy decision or a move", () => {
    expect(hasSubstance(s({ tickers: ["AAPL"] }))).toBe(true);
    expect(hasSubstance(s({ title: "Exports rise 4.2% in November" }))).toBe(true);
    expect(hasSubstance(s({ title: "Central bank holds rates" }))).toBe(true);
    expect(hasSubstance(s({ title: "Officials meet in Doha" }))).toBe(false);
  });

  it("marks routine notices", () => {
    // Live Top stories, 18 Dec 2026 (owner: keep routine notices out).
    expect(
      isRoutine(
        s({ title: "Fed takes action against former Heritage State Bank employee" }),
      ),
    ).toBe(true);
    expect(
      isRoutine(s({ title: "SEC publishes updated US capital markets statistics" })),
    ).toBe(true);
    expect(
      isRoutine(
        s({
          title:
            "Fed announces enforcement action with $50 million penalty against Acme Bank",
        }),
      ),
    ).toBe(false);
    for (const title of [
      "France's Public Debt Rises to 119.6% of GDP in Q3 of 2026",
      "Oil Prices Rise More Than 4 Percent at Settlement",
      "US inflation slows to 2.4% in November",
      "Fed holds rates steady and signals two cuts in 2027",
    ])
      expect(isRoutine(s({ title }))).toBe(false);
    expect(isRoutine(s({ title: "Treasury Bills auction results announced" }))).toBe(
      true,
    );
    expect(isRoutine(s({ title: "Money Market Operations as on December 17" }))).toBe(
      true,
    );
    expect(
      isRoutine(s({ title: "Acme Corp announces $10 million private placement" })),
    ).toBe(true);
    expect(
      isRoutine(s({ title: "Acme Corp announces $300 million private placement" })),
    ).toBe(false);
    expect(isRoutine(s({ title: "Apple beats revenue forecasts" }))).toBe(false);
  });

  it("links a mover to a story only when the story names the company (AMD finding)", () => {
    const coop = s({
      title: "Directions under Section 35A to a co-operative bank",
      tickers: ["AMD", "ADBE"],
    });
    const amd = s({ title: "AMD unveils new data-centre chips", tickers: ["AMD"] });
    expect(namesCompany(coop, "AMD")).toBe(false);
    expect(namesCompany(amd, "AMD")).toBe(true);
    expect(namesCompany(s({ title: "Apple sets record buyback" }), "AAPL")).toBe(true);
    const out = namedMoverStories(
      new Map([
        ["AMD", coop],
        ["ADBE", coop],
      ]),
    );
    expect(out.size).toBe(0);
  });
});

describe("Editor's Picks (6.2)", () => {
  const score = (c: WireCluster) => c.importanceScore;
  it("takes one per desk where possible, skips the page's stories and routine notices", () => {
    const pool = [
      s({
        title: "Fed signals two cuts in 2027",
        section: "economy",
        importanceScore: 70,
      }),
      s({
        title: "Fed minutes of the November meeting",
        section: "economy",
        importanceScore: 90,
      }),
      s({
        title: "KKR agrees $4 billion buyout of a logistics group",
        section: "privateequity",
        importanceScore: 60,
      }),
      s({
        title: "QNB profit rises 8%",
        region: "QA",
        importanceScore: 55,
      }),
      s({
        title: "Nvidia supplier TSMC lifts capex",
        section: "technology",
        importanceScore: 50,
      }),
      s({ title: "Gold rises 1.2% to a record", importanceScore: 80 }),
    ];
    const used = new Set([pool[5]!.slug]);
    const picks = editorsPicks(pool, { now: NOW, used, score });
    expect(picks.map((p) => p.desk)).toEqual(["macro", "deals", "gulf", "tech"]);
    expect(picks.some((p) => p.cluster.title.startsWith("Fed minutes"))).toBe(false);
    expect(picks.some((p) => used.has(p.cluster.slug))).toBe(false);
  });

  it("puts a current pin first and ignores an expired one", () => {
    const a = s({ title: "ECB holds rates at 2%", section: "economy" });
    const b = s({
      title: "Aramco sells $5 billion of bonds",
      region: "SA",
    });
    const picks = editorsPicks([a, b], {
      now: NOW,
      used: new Set(),
      score,
      pins: [
        { slug: b.slug, until: "2026-12-19T00:00:00Z" },
        { slug: a.slug, until: "2026-12-17T00:00:00Z" },
      ],
    });
    expect(picks[0]).toMatchObject({ pinned: true });
    expect(picks[0]!.cluster.slug).toBe(b.slug);
    expect(picks[1]!.pinned).toBe(false);
  });
});

describe("Tech & AI (6.3)", () => {
  it("orders AI, then chips, then data centres, regulation, other tech; essays last", () => {
    expect(techTier(s({ title: "Anthropic raises $5 billion" }))).toBe(1);
    expect(techTier(s({ title: "Micron lifts HBM output" }))).toBe(2);
    expect(techTier(s({ title: "Hyperscalers race to build data centres" }))).toBe(3);
    expect(techTier(s({ title: "EU agrees AI Act guidance" }))).toBe(4);
    expect(
      isAiEssay(
        s({ title: "What church leaders think about AI", section: "technology" }),
      ),
    ).toBe(true);
  });

  it("gives at least three of five places to AI or chips when they exist", () => {
    const pool = [
      s({
        title: "What church leaders think about AI",
        section: "technology",
        importanceScore: 99,
      }),
      s({
        title: "Pentagon wording dispute over software",
        section: "technology",
        importanceScore: 95,
      }),
      s({
        title: "Apple updates its laptops",
        tickers: ["AAPL"],
        section: "technology",
        importanceScore: 90,
      }),
      s({
        title: "Smartphone sales slip 4%",
        section: "technology",
        importanceScore: 85,
      }),
      s({ title: "Nvidia ships new GPUs", section: "technology", importanceScore: 40 }),
      s({
        title: "OpenAI launches a model",
        section: "technology",
        importanceScore: 30,
      }),
      s({ title: "TSMC raises prices", section: "technology", importanceScore: 20 }),
    ];
    const out = techDesk(pool, { now: NOW, used: new Set() });
    expect(out).toHaveLength(5);
    expect(out.filter((c) => techTier(c) <= 2).length).toBeGreaterThanOrEqual(3);
    expect(out[0]!.title).toBe("OpenAI launches a model");
    // General-interest essays sink below every news story.
    expect(out.some((c) => isAiEssay(c))).toBe(false);
  });
});

describe("production findings, 18 Dec (Phase 3 gate)", () => {
  it("keeps routine notices out", () => {
    for (const t of [
      "Monetary Policy Committee dates for 2028",
      "Underwriting auction for ₹33,000 crore Government Securities, December 18, 2026",
      "Governor and Chancellor exchange CPI inflation letters, December 2026",
      "SEC charges RTW with beneficial ownership reporting violations",
    ])
      expect(isRoutine(s({ title: t })), t).toBe(true);
    expect(
      isRoutine(s({ title: "SEC charges bank with $250 million accounting fraud" })),
    ).toBe(false);
  });

  it("keeps substance-free technology stories out of Tech & AI", () => {
    const out = techDesk(
      [
        s({
          title: "Case for year-round giving through gift economies",
          section: "technology",
        }),
        s({
          title: "Pentagon ditches 'friendly fire' for 'incorrect targeting'",
          section: "technology",
        }),
        s({
          title: "AI model produced 52 citations, only two real",
          section: "technology",
        }),
      ],
      { now: NOW, used: new Set() },
    );
    expect(out.map((c) => c.title)).toEqual([
      "AI model produced 52 citations, only two real",
    ]);
  });
});

describe("Editor's Picks follow the Top stories exclusions", () => {
  it("leaves out central-bank speeches", () => {
    const speech = s({
      title:
        "Bowman, Cross Currents in the U.S. Economy and Outlook for Monetary Policy",
      section: "economy",
      sourceIds: ["fed-speeches"],
      importanceScore: 99,
    });
    const decision = s({
      title: "Fed cuts rates by 25 basis points",
      section: "economy",
    });
    const picks = editorsPicks([speech, decision], {
      now: NOW,
      used: new Set(),
      score: (c) => c.importanceScore,
    });
    expect(picks.map((p) => p.cluster.title)).toEqual([
      "Fed cuts rates by 25 basis points",
    ]);
  });
});
