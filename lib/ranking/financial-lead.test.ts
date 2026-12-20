import { describe, expect, it } from "vitest";
import type { WireCluster } from "@/lib/news/read";
import { financialLeadPicks, globalTopFill } from "./financial-lead";

const NOW = Date.parse("2026-12-17T12:00:00Z");
const ago = (h: number) => new Date(NOW - h * 3_600_000).toISOString();

let n = 0;
function story(
  title: string,
  over: Partial<WireCluster> = {},
  hoursAgo = 1,
): WireCluster {
  n += 1;
  return {
    slug: `s${n}`,
    title,
    sourceTitle: title,
    dek: null,
    region: "GLOBAL",
    section: "markets",
    entities: [],
    topics: [],
    tickers: [],
    sourceIds: [`src${n}`],
    sourceCount: 1,
    articleIds: [n],
    eventTime: ago(hoursAgo),
    importanceScore: 0,
    ...over,
  } as unknown as WireCluster;
}

const titles = (list: readonly WireCluster[]) =>
  financialLeadPicks(list, { now: NOW }).map((p) => p.cluster.title);

describe("financial lead rule (owner, 2026-12-17)", () => {
  it("leads with global IPOs, big deals and blue-chip results, not routine notices", () => {
    const picks = financialLeadPicks(
      [
        story("Result of the 14-day Variable Rate Repo auction"),
        story("Money Market Operations as on December 14, 2026"),
        story("Anthropic prices IPO on Nasdaq in record AI listing", {
          sourceCount: 4,
        }),
        story("JPMorgan agrees to buy fintech lender for $2.4 billion"),
        story("Microsoft quarterly profit beats estimates on cloud demand"),
        story("Oil rises as US inventories fall"),
      ],
      { now: NOW },
    );
    expect(picks.map((p) => p.category)).toEqual(["ipo", "deal", "earnings"]);
    expect(picks[0]!.label).toBe("Global · IPO");
  });

  it("keeps Gulf and India-centric stories out of the lead places", () => {
    expect(
      titles([
        story("Saudi Aramco unit prices $3 billion IPO on Tadawul", { region: "SA" }),
        story("Indian fintech files for $1 billion IPO on NSE"),
        story("Emirates NBD to acquire Turkish lender for $1.5 billion", {
          region: "AE",
        }),
        story("Goldman Sachs third-quarter revenue rises 12%"),
      ]),
    ).toEqual(["Goldman Sachs third-quarter revenue rises 12%"]);
  });

  it("counts a bank or financial-institution merger only when it matters", () => {
    // Size stated, a blue chip involved, or several sources: leads.
    expect(
      titles([story("Canadian lender agrees $1.2 billion merger with regional bank")]),
    ).toHaveLength(1);
    expect(titles([story("HSBC completes acquisition of asset manager")])).toHaveLength(
      1,
    );
    expect(
      titles([
        story("Royal Bank of Canada completes acquisition of Yarra Capital", {
          sourceCount: 2,
        }),
      ]),
    ).toHaveLength(1);
    // A small brokerage or holding-company deal from one press release: does not.
    expect(
      titles([
        story(
          "Newmark Expands Canadian Brokerage Business with Acquisition of ENCOR Advisors",
        ),
        story("Banner Capital Completes Seaway Group Acquisition"),
      ]),
    ).toEqual([]);
  });

  it("does not treat a blank-cheque shell's listing as a global IPO", () => {
    expect(
      titles([
        story("Energia Acquisition Corp files S-1 for a US initial public offering", {
          sourceCount: 3,
        }),
      ]),
    ).toEqual([]);
  });

  it("uses central banks and market moves only to fill places left empty", () => {
    expect(
      titles([
        story("Fed cuts rates by 25 basis points"),
        story("Nvidia agrees to buy chip designer for $5 billion"),
      ]),
    ).toEqual([
      "Nvidia agrees to buy chip designer for $5 billion",
      "Fed cuts rates by 25 basis points",
    ]);
  });

  it("prefers the last 24 hours and reaches back to 48 only when too few qualify", () => {
    const old = story("Apple to buy streaming startup for $3 billion", {}, 30);
    const fresh1 = story("Amazon third-quarter revenue beats forecasts", {}, 2);
    const fresh2 = story(
      "HSBC agrees to sell French unit to private equity buyer",
      {},
      3,
    );
    expect(titles([old, fresh1, fresh2])).not.toContain(old.title);
    expect(titles([old, fresh1])).toContain(old.title);
    // Weekends (owner, 2026-12-20): a third window reaches back 72 hours.
    expect(titles([story("Tesla profit falls", {}, 60)])).toEqual([
      "Tesla profit falls",
    ]);
    expect(titles([story("Tesla profit falls", {}, 80)])).toEqual([]);
  });

  it("never leads with opinion, and returns nothing when nothing qualifies", () => {
    expect(
      titles([
        story("Opinion: why the Anthropic IPO is overpriced", { sourceCount: 3 }),
        story("State Government Securities - Full Auction Result"),
      ]),
    ).toEqual([]);
  });

  it("takes at most three stories, one per company", () => {
    const picks = titles([
      story("Apple quarterly revenue beats estimates", { tickers: ["AAPL"] }),
      story("Apple profit rises on iPhone demand", { tickers: ["AAPL"] }),
      story("Microsoft quarterly profit beats estimates", { tickers: ["MSFT"] }),
      story("Nvidia revenue doubles in third quarter", { tickers: ["NVDA"] }),
      story("Alphabet profit rises on cloud", { tickers: ["GOOGL"] }),
    ]);
    expect(picks).toHaveLength(3);
    expect(picks.filter((t) => t.startsWith("Apple"))).toHaveLength(1);
  });
});

describe("global first in Top stories (owner, 2026-12-20)", () => {
  const score = (c: WireCluster) => c.importanceScore;
  const fill = (list: WireCluster[], need = 2) =>
    globalTopFill(list, { now: NOW, need, score }).map((p) => p.cluster.title);

  it("fills with the most important global stories, never Gulf or India-centric ones", () => {
    const list = [
      story("Qatar real estate sales fall over past week", {
        region: "QA",
        importanceScore: 9,
      }),
      story("Sensex closes higher as rupee firms", { importanceScore: 8 }),
      story("Opinion: why markets are wrong about rates", { importanceScore: 7 }),
      story("Oil prices rise more than 4 percent at settlement", {
        importanceScore: 5,
      }),
      story("European stocks close mixed", { importanceScore: 3 }),
      story("US Treasury yields edge lower", { importanceScore: 1 }),
    ];
    expect(fill(list)).toEqual([
      "Oil prices rise more than 4 percent at settlement",
      "European stocks close mixed",
    ]);
  });

  it("reaches back over a weekend (72 hours) when the last 48 have too few", () => {
    const list = [
      story("Wall Street ends week higher on tech rally", { importanceScore: 4 }, 60),
      story("Dollar steadies ahead of Fed minutes", { importanceScore: 2 }, 50),
      story("Old global story", { importanceScore: 9 }, 90),
    ];
    expect(fill(list)).toEqual([
      "Wall Street ends week higher on tech rally",
      "Dollar steadies ahead of Fed minutes",
    ]);
  });
});
