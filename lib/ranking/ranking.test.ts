import { describe, expect, it } from "vitest";
import type { WireCluster } from "@/lib/news/read";
import { composeStack, type StorySlot } from "./compose";
import { classifyEvent } from "./eventType";
import { RANKING_CONFIG } from "./config";
import { rankStories, type RankInput } from "./rankStories";
import { classifyRegion } from "./region";

const NOW = Date.parse("2026-12-15T12:00:00Z");
const ago = (min: number) => new Date(NOW - min * 60_000).toISOString();

let n = 0;
function story(title: string, over: Partial<WireCluster> = {}, minAgo = 30): RankInput {
  n += 1;
  return {
    cluster: {
      slug: `s${n}`,
      title,
      sourceTitle: title,
      dek: null,
      region: "GLOBAL",
      entities: [],
      topics: [],
      tickers: [],
      sourceIds: [`src${n}`],
      sourceCount: 1,
      articleIds: [n],
      eventTime: ago(minAgo),
      ...over,
    } as unknown as WireCluster,
    sourceKinds: { [`src${n}`]: "wire" },
  };
}

const ids = (stack: ReturnType<typeof composeStack>) =>
  stack.slots.map((s) => (s.kind === "story" ? s.story.cluster.title : "WRAP"));

/** A day with plenty of both: four International, four Middle East stories. */
function busyDay(): RankInput[] {
  return [
    story("Fed cuts rates by 25 basis points"),
    story("ECB holds rates steady as inflation eases"),
    story("US CPI rises 3.1% in November"),
    story("Nvidia agrees to buy chip designer for $5 billion"),
    story("Saudi Aramco prices $3 billion bond on Tadawul debut", { region: "SA" }),
    story("Qatar GDP grows 2.4% in third quarter", { region: "QA" }),
    story("Emirates NBD third-quarter profit rises 12%", { region: "AE" }),
    story("Abu Dhabi's ADQ buys $2 billion stake in logistics group", { region: "AE" }),
  ];
}

describe("A1: importance scoring", () => {
  it("a central bank rate decision beats a big-cap earnings story", () => {
    const [top] = rankStories(
      [
        story("Apple quarterly results beat forecasts"),
        story("Fed cuts rates by 25 basis points"),
      ],
      NOW,
    );
    expect(top?.eventType).toBe("central_bank");
    expect(top?.cluster.title).toMatch(/^Fed/);
  });

  it("a 9-hour-old story loses to a fresh one of equal weight", () => {
    const ranked = rankStories(
      [
        story("Bank of England cuts rates to 3.5%", {}, 9 * 60),
        story("Bank of Japan raises rates to 1%", {}, 10),
      ],
      NOW,
    );
    expect(ranked[0]?.cluster.title).toMatch(/Bank of Japan/);
    expect(ranked[1]!.decay).toBeLessThan(0.36);
  });

  it("opinion and listicles are excluded from the stack", () => {
    const ranked = rankStories(
      [story("Opinion: why the Fed should cut rates now")],
      NOW,
    );
    expect(ranked[0]?.eventType).toBe("opinion");
    expect(composeStack(ranked, { now: NOW }).slots[0]?.kind).toBe("wrap");
  });

  it("classifies events by the table (deal thresholds, GCC listings, shocks)", () => {
    const c = (t: string, me = false) =>
      classifyEvent(t, null, me, RANKING_CONFIG).type;
    expect(c("OPEC+ agrees to extend output cuts into 2027")).toBe("opec");
    expect(c("Microsoft to acquire games maker for $3.2 billion")).toBe("deal");
    expect(c("Startup raises $30 million in Series B", true)).toBe("deal");
    expect(c("Startup raises $30 million in Series B")).toBe("general");
    expect(c("Small firm IPO on Nasdaq raises $80 million")).toBe("general");
    expect(c("Industries Qatar unit plans IPO on QSE", true)).toBe("major_ipo");
    expect(c("Nikkei plunges 4.2% as yen surges")).toBe("market_shock");
    expect(c("SEC charges hedge fund with fraud")).toBe("regulatory");
    expect(c("UK unveils national budget with tax cuts")).toBe("fiscal");
  });
});

describe("A1: lessons from the first production preview (14 Dec 2026)", () => {
  const c = (t: string) => classifyEvent(t, null, false, RANKING_CONFIG).type;
  it("a regulator's or company's budget is not a fiscal event; a government's is", () => {
    expect(
      c("Statement on Public Company Accounting Oversight Board 2027 budget"),
    ).toBe("general");
    expect(c("Saudi Arabia approves 2027 state budget with smaller deficit")).toBe(
      "fiscal",
    );
    expect(c("UK government unveils budget deficit plan")).toBe("fiscal");
  });
  it("a forecast about a rate decision is not the decision", () => {
    expect(c("QNB Expects ECB to Hike Rates in December")).toBe("general");
    expect(c("Traders bet on Fed cut as yields fall")).toBe("general");
    expect(c("ECB raises rates by 25 basis points")).toBe("central_bank");
  });
  it("'Top GCC Story' needs a GCC lead that outscores every International story", () => {
    const ranked = rankStories(
      [
        story("European stocks close mixed"),
        story("Lesha Bank signs MOU with Kotinos", { region: "QA" }, 90),
      ],
      NOW,
    );
    const stack = composeStack(ranked, { now: NOW });
    expect(stack.slots[0]?.kind).toBe("wrap");
    const s3 = stack.slots.find((s) => s.slot === 3) as StorySlot;
    expect(s3.badges).not.toContain("Top GCC Story");
  });
  it("ceremonial messages never enter the stack", () => {
    expect(c("GAC chairman calls Qatar National Day cherished occasion")).toBe(
      "ceremonial",
    );
    const ranked = rankStories(
      [
        story("GAC chairman calls Qatar National Day cherished occasion", {
          region: "QA",
        }),
      ],
      NOW,
    );
    expect(
      composeStack(ranked, { now: NOW }).slots.filter((s) => s.kind === "story"),
    ).toEqual([]);
  });
  it("'nearly 2 percent' does not clear the 2% market-shock bar", () => {
    expect(c("Japan's Nikkei Gains Nearly 2 Percent on US Tech Rally")).toBe("general");
    expect(c("Nikkei jumps 2.3% on US tech rally")).toBe("market_shock");
  });
  it("general news is not capped at two: real stories fill before Analysis pieces", () => {
    const ranked = rankStories(
      [
        story("Fed cuts rates by 25 basis points"),
        story("European stocks close mixed"),
        story("India auctions government securities"),
        story("Lesha Bank signs MOU with Kotinos", { region: "QA" }),
        story("QFC reviews strategic priorities", { region: "QA" }),
        story("Qatar Airways adds Doha flights", { region: "QA" }),
      ],
      NOW,
    );
    const stack = composeStack(ranked, { now: NOW });
    expect(stack.slots).toHaveLength(6);
    expect(stack.slowNews).toBe(false);
  });
});

describe("A1: region by where the event happens", () => {
  it("Fed = International, even when a Gulf outlet reports it", () => {
    expect(classifyRegion("Fed cuts rates by 25 basis points", null, "QA")).toBe(
      "intl",
    );
  });
  it("a Tadawul IPO = Middle East; a Japan IPO = International", () => {
    expect(
      classifyRegion("Riyadh firm sets Tadawul IPO price range", null, "GLOBAL"),
    ).toBe("me");
    expect(
      classifyRegion("Japan's Kioxia IPO raises $1 billion in Tokyo", null, "QA"),
    ).toBe("intl");
  });
  it("a GCC sovereign fund buying a US company = Middle East", () => {
    expect(
      classifyRegion("QIA buys $1 billion stake in US software firm", null, "GLOBAL"),
    ).toBe("me");
  });
  it("falls back to the stored region only when the text names no place", () => {
    expect(classifyRegion("Bank posts record profit", null, "QA")).toBe("me");
    expect(classifyRegion("Bank posts record profit", null, "GLOBAL")).toBe("intl");
  });
});

describe("A2: clustering", () => {
  it("collapses four reports of one event into one card with N sources", () => {
    const reports = [
      story("Fed cuts rates by 25 basis points", { entities: ["Federal Reserve"] }),
      story("Federal Reserve cuts rates by a quarter point", {
        entities: ["Federal Reserve"],
      }),
      story("Fed lowers interest rates by 25 bps", { entities: ["Federal Reserve"] }),
      story("Fed cuts rates by 25 basis points, signals pause", {
        entities: ["Federal Reserve"],
      }),
    ];
    const ranked = rankStories(reports, NOW);
    expect(ranked).toHaveLength(1);
    expect(ranked[0]?.sourceCount).toBe(4);
    expect(ranked[0]?.corroboration).toBeCloseTo(1.3);
  });
});

describe("A3: stack composition", () => {
  it("slots run International, International, ME, ME, International, ME — exactly 3/3", () => {
    const stack = composeStack(rankStories(busyDay(), NOW), { now: NOW });
    const pools = stack.slots.map((s) => s.pool);
    expect(pools).toEqual(["intl", "intl", "me", "me", "intl", "me"]);
    expect(stack.slots).toHaveLength(6);
    expect(stack.slots.every((s) => s.kind === "story")).toBe(true);
  });

  it("the hero is always International, even when a GCC story scores higher", () => {
    const ranked = rankStories(
      [
        story("SAMA raises rates by 50 basis points in surprise move", {
          region: "SA",
        }),
        story("US retail sales rise 0.4% in November"),
        story("Nvidia agrees to buy chip designer for $5 billion"),
      ],
      NOW,
    );
    const top = ranked[0]!;
    expect(top.pool).toBe("me");
    const stack = composeStack(ranked, { now: NOW });
    const hero = stack.slots[0] as StorySlot;
    expect(hero.pool).toBe("intl");
    const s3 = stack.slots[2] as StorySlot;
    expect(s3.story.cluster.title).toMatch(/^SAMA/);
    expect(s3.badges).toContain("Top GCC Story");
    expect(s3.emphasis).toBe(true);
  });

  it("with no International story of weight ≥ 75 the hero is the Global Markets Wrap, never GCC", () => {
    const ranked = rankStories(
      [
        story("Qatar GDP grows 2.4% in third quarter", { region: "QA" }),
        story("Saudi Aramco prices $3 billion bond on Tadawul", { region: "SA" }),
        story("Retailer opens new store in London"),
      ],
      NOW,
    );
    const stack = composeStack(ranked, { now: NOW });
    expect(stack.slots[0]?.kind).toBe("wrap");
    expect(stack.slots.find((s) => s.slot === 1)?.pool).toBe("intl");
  });

  it("a GCC breaking story goes to the Breaking bar and slot 3, not the hero", () => {
    const ranked = rankStories(
      [
        story("SAMA cuts rates by 25 basis points", { region: "SA" }, 20),
        story("ECB holds rates steady as inflation eases", {}, 240),
        ...busyDay().slice(3),
      ],
      NOW,
    );
    const stack = composeStack(ranked, { now: NOW });
    expect(stack.breaking?.cluster.title).toMatch(/^SAMA/);
    const hero = stack.slots[0] as StorySlot;
    expect(hero.pool).toBe("intl");
    expect((stack.slots[2] as StorySlot).story.cluster.title).toMatch(/^SAMA/);
    expect((stack.slots[2] as StorySlot).badges).toContain("Breaking");
  });

  it("an International breaking story takes the hero", () => {
    const ranked = rankStories(
      [
        story("Fed cuts rates by 50 basis points in emergency move", {}, 15),
        ...busyDay().slice(1),
      ],
      NOW,
    );
    const stack = composeStack(ranked, { now: NOW });
    expect((stack.slots[0] as StorySlot).badges).toContain("Breaking");
    expect(stack.breaking?.cluster.title).toMatch(/^Fed/);
  });

  it("slow news: empty slots are filled with labelled Analysis pieces, never filler news", () => {
    const ranked = rankStories(
      [
        story("Fed cuts rates by 25 basis points"),
        story("Qatar GDP grows 2.4%", { region: "QA" }),
      ],
      NOW,
    );
    const analysis = rankStories(
      [story("The week ahead: payrolls and three central banks", {}, 60)].map((s) => ({
        ...s,
        kind: "analysis" as const,
      })),
      NOW,
    ).map((s) => ({ ...s, fillLabel: "Week Ahead" as const }));
    const stack = composeStack(ranked, { now: NOW, fill: analysis });
    expect(stack.slowNews).toBe(true);
    const filled = stack.slots.filter(
      (s): s is StorySlot => s.kind === "story" && s.badges.includes("Week Ahead"),
    );
    expect(filled).toHaveLength(1);
  });

  it("no more than one story per company and two per event type", () => {
    const ranked = rankStories(
      [
        story("Fed cuts rates by 25 basis points"),
        story("ECB cuts rates by 25 basis points"),
        story("Bank of England cuts rates by 25 basis points"),
        story("Apple quarterly results beat forecasts", { tickers: ["AAPL"] }),
        story("Apple revenue hits record in fourth quarter", { tickers: ["AAPL"] }, 40),
      ],
      NOW,
    );
    const stack = composeStack(ranked, { now: NOW });
    const placed = stack.slots.filter((s): s is StorySlot => s.kind === "story");
    expect(placed.filter((s) => s.story.eventType === "central_bank")).toHaveLength(2);
    expect(placed.filter((s) => s.story.companyKey === "AAPL")).toHaveLength(1);
  });
});

describe("A4: editor overrides", () => {
  it("killed stories never appear", () => {
    const ranked = rankStories(busyDay(), NOW);
    const kill = ranked[0]!.cluster.slug;
    const stack = composeStack(ranked, {
      now: NOW,
      overrides: [{ slug: kill, action: "kill", expiresAt: ago(-60) }],
    });
    expect(
      stack.slots.some((s) => s.kind === "story" && s.story.cluster.slug === kill),
    ).toBe(false);
  });

  it("a Middle East story leads only with an explicit allowRegionalHero pin", () => {
    const ranked = rankStories(busyDay(), NOW);
    const gcc = ranked.find((s) => s.pool === "me")!;
    const plain = composeStack(ranked, {
      now: NOW,
      overrides: [
        { slug: gcc.cluster.slug, action: "pin", slot: 1, expiresAt: ago(-60) },
      ],
    });
    expect(plain.slots[0]?.pool).toBe("intl");
    const allowed = composeStack(ranked, {
      now: NOW,
      overrides: [
        {
          slug: gcc.cluster.slug,
          action: "pin",
          slot: 1,
          allowRegionalHero: true,
          expiresAt: ago(-60),
        },
      ],
    });
    expect((allowed.slots[0] as StorySlot).story.cluster.slug).toBe(gcc.cluster.slug);
    expect((allowed.slots[0] as StorySlot).badges).toContain("Pinned");
  });

  it("an expired override has no effect", () => {
    const ranked = rankStories(busyDay(), NOW);
    const top = ranked[0]!.cluster.slug;
    const stack = composeStack(ranked, {
      now: NOW,
      overrides: [{ slug: top, action: "kill", expiresAt: ago(5) }],
    });
    expect(ids(stack).length).toBe(6);
    expect(
      stack.slots.some((s) => s.kind === "story" && s.story.cluster.slug === top),
    ).toBe(true);
  });
});
