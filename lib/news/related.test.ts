import { describe, expect, it } from "vitest";
import { relatedStories } from "./related";
import type { WireCluster } from "./read";

const c = (slug: string, over: Partial<WireCluster>, hoursAgo = 1) =>
  ({
    slug,
    title: slug,
    entities: [],
    tickers: [],
    topics: [],
    eventTime: new Date(
      Date.parse("2026-12-10T06:00:00Z") - hoursAgo * 3_600_000,
    ).toISOString(),
    ...over,
  }) as unknown as WireCluster;

describe("related stories (#23)", () => {
  it("entity > ticker > topic, newest first; unrelated stories are left out", () => {
    const oil = c("oil", { entities: ["OPEC"], tickers: ["XOM"], topics: ["energy"] });
    const pool = [
      c("sec", { topics: ["regulation"] }),
      c("jury", {}),
      c("energy-old", { topics: ["energy"] }, 30),
      c("energy-new", { topics: ["energy"] }, 2),
      c("exxon", { tickers: ["XOM"] }, 5),
      c("opec", { entities: ["opec"] }, 20),
      oil,
    ];
    expect(relatedStories(oil, pool).map((x) => x.slug)).toEqual([
      "opec",
      "exxon",
      "energy-new",
      "energy-old",
    ]);
  });
});

describe("a shared country or the gcc topic is not a relation (upgrade audit 3.2.8)", () => {
  it("does not list Qatar sport under a Qatar gold-price story", () => {
    const gold = c("gold", { entities: ["Gold", "Qatar"], topics: ["gcc"] });
    const horses = c("horses", { entities: ["Qatar"], topics: ["gcc", "sports"] });
    const basketball = c("basketball", {
      entities: ["Qatar"],
      topics: ["gcc", "sports"],
    });
    const bond = c("bond", { entities: ["Gold"], topics: [] });
    expect(
      relatedStories(gold, [gold, horses, basketball, bond]).map((r) => r.slug),
    ).toEqual(["bond"]);
  });
});
