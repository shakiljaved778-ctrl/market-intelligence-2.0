import { describe, expect, it } from "vitest";
import type { WireCluster } from "@/lib/news/read";
import {
<<<<<<< HEAD
=======
  FRONT_PAGE_CONFIG,
>>>>>>> origin/main
  frontPageClass,
  frontPageScore,
  frontPageVerdict,
  independentSources,
  selectFrontPage,
  showImportance,
} from "./front-page";

// 1 Jan 2027, 05:36 UTC (08:36 Doha): the owner's audit moment.
const NOW = Date.parse("2027-01-01T05:36:00Z");
const h = (hours: number) => new Date(NOW - hours * 3_600_000).toISOString();
const KINDS: Record<string, string> = {
  "qna-economy-international": "wire",
  "qna-economy-local": "wire",
  "bbc-business": "outlet",
  "cnbc-finance": "outlet",
  "fed-press": "primary",
  "rbi-press": "regulator",
  "nasa-news": "primary",
  "prnewswire-mergers": "outlet",
  "sec-edgar-8k": "regulator",
};

let n = 0;
function story(over: Partial<WireCluster> & { title: string }): WireCluster {
  n += 1;
  return {
    slug: `s${n}`,
    tickers: [],
    topics: [],
    entities: [],
    sourceIds: ["qna-economy-international"],
    sourceCount: 1,
    eventTime: h(3),
    importanceScore: 20,
    section: "markets",
    region: "GLOBAL",
    dek: null,
    ...over,
  } as WireCluster;
}

const twoSources = ["qna-economy-international", "bbc-business"];

describe("front-page gate (upgrade brief A3)", () => {
  it("keeps the 1 Jan homepage filler out: small clinic deal, car sales, visitors", () => {
    const rx = story({
      title: "RxWellness acquires Olympia, adds four clinics",
      sourceIds: ["prnewswire-mergers"],
      section: "ma",
    });
    const cars = story({
      title: "New car sales in France rise 6.55% in 2026",
      section: "economy",
    });
    const visitors = story({
      title: "Qatar welcomes 3.9 million visitors in 2026",
      region: "QA",
      section: "economy",
    });
    for (const c of [rx, cars, visitors])
      expect(frontPageVerdict(c, KINDS).eligible, c.title).toBe(false);
  });

  it("never lets NASA, routine RBI notices or local sport in", () => {
    expect(
      frontPageVerdict(
        story({
          title: "NASA tests new spacesuit fabric",
          sourceIds: ["nasa-news"],
          section: "science",
        }),
        KINDS,
      ).eligible,
    ).toBe(false);
    expect(
      frontPageVerdict(
        story({
          title: "Result of the overnight variable rate repo auction",
          sourceIds: ["rbi-press"],
          section: "economy",
        }),
        KINDS,
      ).eligible,
    ).toBe(false);
    expect(
      frontPageVerdict(
        story({
          title: "Al Sadd beat Al Rayyan in Qatar Stars League",
          section: "sports",
        }),
        KINDS,
      ).eligible,
    ).toBe(false);
  });

  it("admits market-moving news reported by two independent sources", () => {
    const close = story({
      title: "US stocks end 2026 with weak final session",
      sourceIds: twoSources,
      sourceCount: 2,
    });
    const v = frontPageVerdict(close, KINDS);
    expect(v).toMatchObject({ eligible: true, cls: "markets", pool: "intl" });
  });

<<<<<<< HEAD
  it("needs two sources unless one primary source announces a major event", () => {
    const single = story({ title: "Oil prices jump on fears of US strike on Iran" });
    expect(frontPageVerdict(single, KINDS)).toMatchObject({
=======
  it("uses one source for now (owner, 2 Jan 2027)", () => {
    expect(FRONT_PAGE_CONFIG.minIndependentSources).toBe(1);
    const single = story({ title: "Oil prices jump on fears of US strike on Iran" });
    expect(frontPageVerdict(single, KINDS)).toMatchObject({
      eligible: true,
      cls: "trade_geopolitics",
    });
  });

  it("with the brief's two-source bar, needs two sources unless one primary source announces a major event", () => {
    const TWO = { ...FRONT_PAGE_CONFIG, minIndependentSources: 2 };
    const single = story({ title: "Oil prices jump on fears of US strike on Iran" });
    expect(frontPageVerdict(single, KINDS, TWO)).toMatchObject({
>>>>>>> origin/main
      eligible: false,
      reason: "one source",
    });
    const minutes = story({
      title: "Minutes of the Federal Open Market Committee, December 8-9, 2026",
      sourceIds: ["fed-press"],
      section: "economy",
    });
    expect(frontPageVerdict(minutes, KINDS)).toMatchObject({
      eligible: true,
      cls: "central_bank",
    });
  });

  it("counts two desks of one agency as one source", () => {
    expect(
      independentSources(
        story({
          title: "x",
          sourceIds: ["qna-economy-local", "qna-economy-international"],
        }),
      ),
    ).toBe(1);
  });

  it("holds a story whose title does not match its reports, and non-English items", () => {
    expect(
      frontPageVerdict(
        story({ title: "Minutes of the FOMC", sourceIds: twoSources, titleHeld: true }),
        KINDS,
      ).reason,
    ).toBe("title does not match its reports");
    expect(
      frontPageVerdict(
        story({
          title:
            "Pudu Robotics sichert sich rund 100 Millionen Dollar in neuer Finanzierungsrunde",
          sourceIds: twoSources,
        }),
        KINDS,
      ).reason,
    ).toBe("not English");
  });

  it("applies the deal and IPO size thresholds", () => {
    expect(
      frontPageClass(story({ title: "Acme to acquire Beta for $400 million" })),
    ).toBeNull();
    expect(
      frontPageClass(story({ title: "Acme to acquire Beta for $2.5 billion" })),
    ).toBe("deal");
    expect(
      frontPageClass(
        story({
          title: "Gulf Bank to acquire Oman lender for $300 million",
          region: "KW",
        }),
      ),
    ).toBe("deal");
  });

  it("classifies tariffs and export limits as trade and geopolitics", () => {
    expect(
      frontPageClass(story({ title: "US raises tariffs on Canadian cars to 35%" })),
    ).toBe("trade_geopolitics");
    expect(
      frontPageClass(
        story({ title: "New US limits on Chinese access to chip technology" }),
      ),
    ).toBe("trade_geopolitics");
  });
});

describe("frontPageScore (A4)", () => {
  it("ranks a broad macro story above a corporate one of the same coverage", () => {
    const fed = story({
      title: "Fed minutes show further rate rises judged likely",
      sourceIds: twoSources,
    });
    const deal = story({
      title: "Acme to acquire Beta for $2.5 billion",
      sourceIds: twoSources,
    });
    const a = frontPageScore(fed, "central_bank", "intl", NOW);
    const b = frontPageScore(deal, "deal", "intl", NOW);
    expect(a.total).toBeGreaterThan(b.total);
  });

  it("decays corporate news twice as fast as macro news", () => {
    const old = { ...story({ title: "x", sourceIds: twoSources }), eventTime: h(24) };
    expect(frontPageScore(old, "macro", "intl", NOW).decay).toBeCloseTo(0.707, 2);
    expect(frontPageScore(old, "deal", "intl", NOW).decay).toBeCloseTo(0.5, 2);
  });

  it("a new report refreshes a running story", () => {
    const running = {
      ...story({ title: "Oil jumps on Iran strike fears", sourceIds: twoSources }),
      eventTime: h(30),
      reports: [
        { source: "QNA", at: h(30) },
        { source: "BBC", at: h(1) },
      ],
    };
    expect(frontPageScore(running, "markets", "intl", NOW).decay).toBeGreaterThan(0.95);
  });

  it("gives traction points for outlets joining recently", () => {
    const base = story({
      title: "Dollar hits highest since March 2025",
      sourceIds: twoSources,
    });
    const quiet = frontPageScore({ ...base, reports: [] }, "markets", "intl", NOW);
    const growing = frontPageScore(
      {
        ...base,
        reports: [
          { source: "QNA", at: h(2) },
          { source: "BBC", at: h(1) },
          { source: "CNBC", at: h(0.5) },
        ],
      },
      "markets",
      "intl",
      NOW,
    );
    expect(growing.parts.traction).toBeGreaterThan(quiet.parts.traction);
  });
});

describe("selectFrontPage (A5)", () => {
  const pool = () => [
    story({
      title: "RxWellness acquires Olympia, adds four clinics",
      sourceIds: ["prnewswire-mergers"],
      section: "ma",
    }),
    story({ title: "New car sales in France rise 6.55% in 2026", section: "economy" }),
    story({
      title: "US stocks end 2026 with weak final session",
      sourceIds: twoSources,
    }),
    story({
      title: "Oil and Treasury yields jump on Iran strike fears",
      sourceIds: twoSources,
    }),
    story({
      title: "Dollar at highest since March 2025 on Fed rate-rise bets",
      sourceIds: twoSources,
    }),
    story({
      title: "Aramco signs $11 billion gas deal with partners",
      region: "SA",
      sourceIds: ["qna-economy-international", "saudi-gazette-business"],
    }),
  ];

  it("leads with an international story and keeps the filler out", () => {
    const sel = selectFrontPage(pool(), { now: NOW, sourceKinds: KINDS });
    expect(sel.lead?.region).toBe("GLOBAL");
    const titles = [sel.lead, ...sel.top].map((c) => c?.title);
    expect(titles).not.toContain("RxWellness acquires Olympia, adds four clinics");
    expect(titles).not.toContain("New car sales in France rise 6.55% in 2026");
    expect(titles).toContain("Aramco signs $11 billion gas deal with partners");
  });

  it("never puts a Gulf story in the lead", () => {
    const sel = selectFrontPage(
      [
        story({
          title: "Aramco signs $11 billion gas deal with partners",
          region: "SA",
          sourceIds: ["qna-economy-international", "saudi-gazette-business"],
        }),
      ],
      { now: NOW, sourceKinds: KINDS },
    );
    expect(sel.lead).toBeNull();
    expect(sel.top).toHaveLength(1);
  });

  it("shows fewer stories rather than lowering the bar", () => {
    const sel = selectFrontPage(pool().slice(0, 3), { now: NOW, sourceKinds: KINDS });
    expect([sel.lead, ...sel.top].filter(Boolean)).toHaveLength(1);
  });

  it("keeps at most two stories of one class", () => {
    const markets = ["Stocks fall", "Oil jumps", "Gold climbs", "Dollar rises"].map(
      (t) => story({ title: `${t} as investors weigh Fed`, sourceIds: twoSources }),
    );
    const sel = selectFrontPage(markets, { now: NOW, sourceKinds: KINDS });
    expect([sel.lead, ...sel.top].filter(Boolean)).toHaveLength(2);
  });

  it("on a weekend leads with the last session's wrap, labelled", () => {
    const wrap = story({
      title: "Wall Street closes lower in final session of the year",
      eventTime: h(40),
    });
<<<<<<< HEAD
    const sel = selectFrontPage([wrap], { now: NOW, sourceKinds: KINDS });
=======
    // A one-source wrap is eligible in its own right today; with the brief's
    // two-source bar it is not, and it still leads as "Last session".
    const sel = selectFrontPage([wrap], {
      now: NOW,
      sourceKinds: KINDS,
      config: { ...FRONT_PAGE_CONFIG, minIndependentSources: 2 },
    });
>>>>>>> origin/main
    expect(sel.lead?.slug).toBe(wrap.slug);
    expect(sel.leadLabel).toBe("Last session");
  });
});

describe("score on cards (A5)", () => {
  it("is hidden below 40", () => {
    expect(showImportance(20)).toBe(false);
    expect(showImportance(40)).toBe(true);
  });
});
