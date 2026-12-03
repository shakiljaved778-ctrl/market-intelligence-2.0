import { describe, expect, it } from "vitest";
import type { WireCluster } from "./read";
import {
  moversRule,
  selectWallStreet,
  storiesForMovers,
  wallStreetKind,
  wallStreetMovers,
  WALL_STREET_CONFIG,
} from "./wall-street";

const NOW = Date.parse("2026-12-01T15:00:00Z");
let n = 0;
const s = (over: Partial<WireCluster>, hoursAgo = 1): WireCluster =>
  ({
    slug: `w${++n}`,
    title: `Story ${n}`,
    dek: null,
    section: "markets",
    region: "GLOBAL",
    tickers: [],
    topics: [],
    entities: [],
    sourceIds: ["the-conversation"],
    sourceCount: 1,
    importanceScore: 0.5,
    eventTime: new Date(NOW - hoursAgo * 3_600_000).toISOString(),
    ...over,
  }) as WireCluster;

describe("Wall Street kinds", () => {
  it("a Fed policy release is Fed news; a bank-application approval is not", () => {
    expect(
      wallStreetKind(
        s({
          sourceIds: ["fed-press"],
          title: "Federal Reserve issues FOMC statement",
          topics: ["monetary_policy"],
        }),
      ),
    ).toBe("fed");
    expect(
      wallStreetKind(
        s({
          sourceIds: ["fed-press"],
          title:
            "Federal Reserve Board announces approval of application by Acme Bancorp",
        }),
      ),
    ).toBeNull();
    expect(
      wallStreetKind(s({ sourceIds: ["fed-speeches"], title: "Speech by Governor X" })),
    ).toBe("fed");
  });

  it("another outlet's report is Fed news only when it names the Fed and a policy term", () => {
    expect(
      wallStreetKind(
        s({ title: "Fed holds interest rates steady as inflation cools" }),
      ),
    ).toBe("fed");
    expect(wallStreetKind(s({ title: "Fed chair visits a school" }))).toBeNull();
  });

  it("a foreign central bank's notice is not Wall Street news", () => {
    expect(
      wallStreetKind(
        s({
          sourceIds: ["rbi-press"],
          title: "RBI announces variable rate repo auction",
          topics: ["monetary_policy"],
        }),
      ),
    ).toBeNull();
  });

  it("US fiscal policy needs a US context; another country's budget does not count", () => {
    expect(
      wallStreetKind(s({ title: "U.S. federal deficit widens in November" })),
    ).toBe("fiscal");
    expect(wallStreetKind(s({ title: "Australia budget deficit narrows" }))).toBeNull();
    const cbo = (title: string) =>
      wallStreetKind(s({ sourceIds: ["cbo-publications"], title }));
    expect(cbo("Monthly Budget Review: Summary for Fiscal Year 2026")).toBe("fiscal");
    expect(cbo("The Budget and Economic Outlook: 2026 to 2036")).toBe("fiscal");
    // The CBO publishes on other things too (probe, 2026-12-01).
    expect(cbo("The Navy's New Battleship Program")).toBeNull();
    expect(cbo("A Privilege to Lead CBO")).toBeNull();
  });

  it("US economic data is US-economy news; another country's data is not", () => {
    expect(
      wallStreetKind(
        s({ title: "US economy grew faster than expected in the third quarter" }),
      ),
    ).toBe("economy");
    expect(wallStreetKind(s({ title: "US jobless claims decline again" }))).toBe(
      "economy",
    );
    expect(
      wallStreetKind(
        s({ sourceIds: ["bls-news"], title: "Employment Situation Summary" }),
      ),
    ).toBe("economy");
    expect(
      wallStreetKind(s({ title: "Japan GDP shrinks in third quarter" })),
    ).toBeNull();
    expect(
      wallStreetKind(s({ title: "Tell us: did inflation change your plans?" })),
    ).toBeNull();
  });

  it("earnings and deals count for listed US companies", () => {
    expect(
      wallStreetKind(
        s({
          title: "Apple quarterly results",
          topics: ["earnings"],
          tickers: ["AAPL"],
        }),
      ),
    ).toBe("earnings");
    expect(
      wallStreetKind(
        s({ title: "Acme (NASDAQ: ACME) to be acquired by Beta", topics: ["mergers"] }),
      ),
    ).toBe("deal");
    expect(
      wallStreetKind(s({ title: "Private firm profit rises", topics: ["earnings"] })),
    ).toBeNull();
  });

  it("SEC filings: 8-K results are earnings, S-1 registrations are IPOs", () => {
    expect(
      wallStreetKind(
        s({
          sourceIds: ["sec-edgar-8k"],
          title: "Apple Inc. files earnings release with the SEC",
          topics: ["earnings"],
        }),
      ),
    ).toBe("earnings");
    expect(
      wallStreetKind(
        s({ sourceIds: ["sec-edgar-registrations"], title: "Acme files S-1" }),
      ),
    ).toBe("ipo");
  });

  it("a story about a share that moved past the threshold is a big mover", () => {
    const movers = new Map([["NVDA", -6.2]]);
    expect(
      wallStreetKind(s({ title: "Chipmaker news", tickers: ["NVDA"] }), movers),
    ).toBe("mover");
    expect(wallStreetKind(s({ title: "Chipmaker news", tickers: ["NVDA"] }))).toBe(
      "company",
    );
  });

  it("a company-name match outside business sections is not company news", () => {
    // Live, 2026-12-01: "Amazon" the river matched AMZN in a science story.
    const amazon = {
      title: "How to save the Congo Basin's forests from the fate of the Amazon",
      tickers: ["AMZN"],
    };
    expect(wallStreetKind(s({ ...amazon, section: "science" }))).toBeNull();
    expect(
      wallStreetKind(s({ ...amazon, section: "science" }), new Map([["AMZN", 5]])),
    ).toBeNull();
    expect(wallStreetKind(s({ ...amazon, section: "markets" }))).toBe("company");
    expect(
      wallStreetKind(
        s({
          section: "world",
          sourceIds: ["sec-edgar-8k"],
          title: "Amazon.com (AMZN) files",
        }),
      ),
    ).toBe("company");
  });

  it("Gulf, Eureka and sports stories are never in the block", () => {
    const fed = { title: "Fed cuts interest rate", sourceIds: ["fed-press"] };
    expect(wallStreetKind(s({ ...fed, region: "QA" }))).toBeNull();
    expect(wallStreetKind(s({ ...fed, section: "eureka" }))).toBeNull();
    expect(wallStreetKind(s({ ...fed, section: "sports" }))).toBeNull();
  });
});

describe("Wall Street selection", () => {
  it("orders by importance, caps each kind and skips stale or excluded stories", () => {
    const fed = (score: number) =>
      s({ sourceIds: ["fed-speeches"], title: "Speech", importanceScore: score });
    const wire = [
      fed(0.9),
      fed(0.8),
      fed(0.7), // third Fed item: over maxPerKind
      s({ title: "Wall Street rallies", importanceScore: 0.6 }),
      s({ title: "S&P 500 record", importanceScore: 0.95 }, 30), // too old
      s({ title: "Nasdaq slips", importanceScore: 0.5, slug: "excluded" }),
      s({ title: "Unrelated science story", importanceScore: 0.99 }),
    ];
    const picks = selectWallStreet(wire, { now: NOW, exclude: new Set(["excluded"]) });
    expect(picks.map((p) => p.cluster.importanceScore)).toEqual([0.9, 0.8, 0.6]);
    expect(picks.filter((p) => p.kind === "fed")).toHaveLength(
      WALL_STREET_CONFIG.maxPerKind,
    );
  });
});

describe("Wall Street movers", () => {
  const q = (symbol: string, changePct: number, hoursAgo = 1) => ({
    symbol,
    changePct,
    asOf: new Date(NOW - hoursAgo * 3_600_000).toISOString(),
  });

  it("only current S&P 500 quotes, biggest moves first, either way", () => {
    const rows = wallStreetMovers(
      [q("AAPL", 1.2), q("NVDA", -7.5), q("SPY", 9), q("TSLA", 4.1), q("MSFT", 12, 60)],
      NOW,
    );
    expect(rows.map((r) => r.symbol)).toEqual(["NVDA", "TSLA", "AAPL"]);
  });

  it("links each mover to the newest story about it", () => {
    const older = s({ tickers: ["NVDA"] }, 5);
    const newer = s({ tickers: ["NVDA"] }, 2);
    const m = storiesForMovers(["NVDA", "AAPL"], [older, newer], NOW);
    expect(m.get("NVDA")).toBe(newer);
    expect(m.has("AAPL")).toBe(false);
  });
});

describe("moversRule (v3 L6)", () => {
  it("states the universe, ranking, cut-off and age limit from config", () => {
    const text = moversRule(61);
    expect(text).toContain("61 S&P 500 companies");
    expect(text).toContain(`top ${WALL_STREET_CONFIG.moversCount}`);
    expect(text).toContain(`older than ${WALL_STREET_CONFIG.moverMaxAgeHours} hours`);
    expect(text).toContain("Not investment advice");
  });
});
