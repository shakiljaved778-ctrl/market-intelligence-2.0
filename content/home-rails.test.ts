import { describe, expect, it } from "vitest";
import { REGION_RAILS, SECTOR_RAILS, inRegion } from "./home-rails";
import type { WireCluster } from "@/lib/news/read";

const c = (over: Partial<WireCluster>): WireCluster =>
  ({
    slug: "s",
    title: "t",
    dek: null,
    section: "markets",
    region: "GLOBAL",
    tickers: [],
    topics: [],
    entities: [],
    ...over,
  }) as WireCluster;
const rail = (id: string) => SECTOR_RAILS.find((r) => r.id === id)!;

describe("sector rails", () => {
  it("banking takes banks, not central banks", () => {
    expect(
      rail("banking").match(
        c({ title: "QNB profit rises as lending grows at the bank" }),
      ),
    ).toBe(true);
    expect(
      rail("banking").match(
        c({ title: "Central bank holds rates", section: "economy" }),
      ),
    ).toBe(false);
  });

  it("energy takes oil and metals stories", () => {
    expect(rail("energy").match(c({ title: "Brent climbs after OPEC+ cut" }))).toBe(
      true,
    );
    expect(
      rail("energy").match(c({ title: "Apple launches phone", section: "technology" })),
    ).toBe(false);
  });

  it("economy takes the economy section and policy topics", () => {
    expect(rail("economy").match(c({ section: "economy" }))).toBe(true);
    expect(rail("economy").match(c({ topics: ["inflation"] }))).toBe(true);
  });

  it("every rail id is unique", () => {
    const ids = [...SECTOR_RAILS, ...REGION_RAILS].map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("region rails", () => {
  it("includes secondary tags", () => {
    const s = c({ region: "SA", title: "Saudi Arabia and Qatar sign gas deal" });
    expect(inRegion(s, "saudi")).toBe(true);
    expect(inRegion(s, "qatar")).toBe(true);
    expect(inRegion(s, "uae")).toBe(false);
  });
});
