import { describe, expect, it } from "vitest";
import { breakingItem, breakingStoryM2, statedUsdBillions } from "./breaking";
import type { WireCluster } from "./read";

const NOW = Date.parse("2026-11-30T12:00:00Z");

function c(over: Partial<WireCluster>): WireCluster {
  return {
    slug: "s",
    title: "Story",
    dek: null,
    section: "markets",
    region: "GLOBAL",
    topics: [],
    tickers: [],
    entities: [],
    sourceIds: ["a"],
    sourceCount: 1,
    articleIds: [1],
    primaryId: 1,
    importanceScore: 0.5,
    eventTime: new Date(NOW - 3_600_000).toISOString(),
    imageUrl: null,
    imageCredit: null,
    ...over,
  } as WireCluster;
}

describe("breaking banner", () => {
  it("flags a fresh central-bank rate decision", () => {
    const item = breakingItem(
      [
        c({
          title: "Fed cuts interest rates by 25 basis points",
          topics: ["monetary_policy"],
        }),
      ],
      { now: NOW },
    );
    expect(item?.kind).toBe("rate");
    expect(item?.label).toBe("Breaking");
  });

  it("ignores a rate story older than the window", () => {
    const old = c({
      title: "ECB holds rates",
      topics: ["monetary_policy"],
      eventTime: new Date(NOW - 10 * 3_600_000).toISOString(),
    });
    expect(breakingItem([old], { now: NOW })).toBeNull();
  });

  it("an editor-flagged live story is Developing and comes first", () => {
    const item = breakingItem(
      [
        c({ slug: "rate", title: "Fed cuts rates", topics: ["monetary_policy"] }),
        c({ slug: "live", title: "Talks continue", eventTime: "2026-11-29T00:00:00Z" }),
      ],
      { now: NOW, liveSlugs: new Set(["live"]) },
    );
    expect(item?.kind).toBe("developing");
  });

  it("an index tracker past the threshold is Breaking", () => {
    const item = breakingItem([], {
      now: NOW,
      moves: [
        {
          label: "S&P 500 (via SPY)",
          changePct: -2.4,
          asOf: "2026-11-30T11:00:00Z",
          href: "/markets",
          maxAgeHours: 12,
        },
      ],
    });
    expect(item?.kind).toBe("index");
    expect(item?.text).toContain("−2.4%");
  });

  it("a small move or an old move is not", () => {
    const moves = [
      {
        label: "S&P 500 (via SPY)",
        changePct: 1.1,
        asOf: "2026-11-30T11:00:00Z",
        href: "/",
        maxAgeHours: 12,
      },
      {
        label: "Nasdaq 100 (via QQQ)",
        changePct: 4,
        asOf: "2026-11-28T11:00:00Z",
        href: "/",
        maxAgeHours: 12,
      },
    ];
    expect(breakingItem([], { now: NOW, moves })).toBeNull();
  });

  it("a big Gulf deal needs a stated US-dollar figure", () => {
    const big = c({
      region: "SA",
      topics: ["mergers"],
      title: "Aramco unit agrees $2.5 billion acquisition",
    });
    const unstated = c({
      region: "SA",
      topics: ["mergers"],
      title: "Aramco unit agrees acquisition",
    });
    expect(breakingItem([big], { now: NOW })?.kind).toBe("deal");
    expect(breakingItem([unstated], { now: NOW })).toBeNull();
  });

  it("reads stated dollar billions and nothing else", () => {
    expect(statedUsdBillions("raises $1.2bn")).toBe(1.2);
    expect(statedUsdBillions("USD 3 billion sukuk")).toBe(3);
    expect(statedUsdBillions("QR 5 billion bond")).toBeNull();
  });

  it("Mizaan 2.0: holds a move that contradicts a recent story, and names its source (#2)", () => {
    const wire = [c({ title: "Oil Prices Decline for 5th Consecutive Day" })];
    const moves = [
      {
        label: "Brent crude",
        changePct: 6.48,
        asOf: "2026-11-29",
        href: "/markets",
        maxAgeHours: 96,
        source: "FRED (EIA)",
      },
    ];
    expect(breakingItem(wire, { now: NOW, moves })?.kind).toBe("oil");
    expect(breakingItem(wire, { now: NOW, moves })?.source).toBe("FRED (EIA)");
    expect(
      breakingItem(wire, { now: NOW, moves, holdContradictions: true }),
    ).toBeNull();
    // A story in the same direction does not hold it.
    const agree = [c({ title: "Oil prices jump on supply cut" })];
    expect(
      breakingItem(agree, { now: NOW, moves, holdContradictions: true })?.kind,
    ).toBe("oil");
  });

  it("Mizaan 2.0 (5.2): Breaking needs materiality, 2+ sources and a confirming move", () => {
    const story = c({
      title: "Nvidia shares jump after record quarter",
      tickers: ["NVDA"],
      sourceCount: 3,
      slug: "nvda",
    });
    const at = new Date(NOW - 30 * 60_000).toISOString();
    const moves = new Map([["NVDA", { changePct: 6, asOf: at }]]);
    const score = () => 80;
    expect(breakingStoryM2([story], { now: NOW, moves, score })?.href).toBe(
      "/news/nvda",
    );
    // One source only: not breaking.
    expect(
      breakingStoryM2([{ ...story, sourceCount: 1 }], { now: NOW, moves, score }),
    ).toBeNull();
    // Below the materiality gate.
    expect(breakingStoryM2([story], { now: NOW, moves, score: () => 70 })).toBeNull();
    // The move goes against the headline.
    const down = new Map([["NVDA", { changePct: -6, asOf: at }]]);
    expect(breakingStoryM2([story], { now: NOW, moves: down, score })).toBeNull();
    // No linked move at all.
    expect(breakingStoryM2([story], { now: NOW, moves: new Map(), score })).toBeNull();
  });
});
