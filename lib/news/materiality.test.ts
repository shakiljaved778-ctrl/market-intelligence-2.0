import { describe, expect, it } from "vitest";
import { materiality, TOP_STORY_MIN } from "./materiality";
import type { WireCluster } from "./read";

const NOW = Date.parse("2026-12-10T08:00:00Z");
const c = (over: Partial<WireCluster>, hoursAgo = 1) =>
  ({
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
    eventTime: new Date(NOW - hoursAgo * 3_600_000).toISOString(),
    ...over,
  }) as unknown as WireCluster;

describe("materiality (5.1)", () => {
  it("scores the audit's low-value top stories below the gate (#4)", () => {
    for (const title of [
      "APOD: 2026 December 8 – Carina Nebula Complex from Roman Space Telescope",
      "Qatar International Weightlifting Cup Continues",
      "Beebop Raises $20M Led by Left Lane Capital to Speed Up Insurance",
      "A Wet Turnaround for the Four Corners",
    ])
      expect(materiality(c({ title }), { now: NOW }).score).toBeLessThan(TOP_STORY_MIN);
  });

  it("scores a fresh, widely covered Fed decision above the gate", () => {
    const m = materiality(
      c({
        title: "Fed holds rates steady, signals two cuts next year",
        topics: ["monetary_policy"],
        sourceCount: 4,
      }),
      { now: NOW },
    );
    expect(m.parts).toMatchObject({ scope: 25, sources: 20, gcc: 15 });
    expect(m.score).toBeGreaterThanOrEqual(TOP_STORY_MIN);
  });

  it("weighs a share's move against its typical move", () => {
    const story = c({
      title: "Nvidia shares jump on record quarter",
      tickers: ["NVDA"],
      sourceCount: 3,
    });
    const big = materiality(story, { now: NOW, moves: new Map([["NVDA", 8]]) });
    const small = materiality(story, {
      now: NOW,
      moves: new Map([["NVDA", 1]]),
      typicalMove: new Map([["NVDA", 3]]),
    });
    expect(big.parts.move).toBe(30);
    expect(small.parts.move).toBe(5);
    expect(big.score).toBeGreaterThan(small.score);
  });

  it("counts a named Gulf company and decays with age", () => {
    const fresh = materiality(
      c({ title: "QNB profit rises 8% in the third quarter" }),
      {
        now: NOW,
      },
    );
    expect(fresh.parts.gcc).toBe(15);
    expect(fresh.parts.scope).toBe(20);
    const old = materiality(
      c({ title: "QNB profit rises 8% in the third quarter" }, 30),
      {
        now: NOW,
      },
    );
    expect(old.parts.fresh).toBe(0);
  });
});
