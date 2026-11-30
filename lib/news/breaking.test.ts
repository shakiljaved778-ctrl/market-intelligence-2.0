import { describe, expect, it } from "vitest";
import { breakingItem, statedUsdBillions } from "./breaking";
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
});
