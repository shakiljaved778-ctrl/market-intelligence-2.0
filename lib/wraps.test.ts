import { describe, expect, it } from "vitest";
import {
  dohaDate,
  eveningWrapStories,
  lastMorningCutoff,
  weekStart,
  weeklyOutlook,
} from "./wraps";
import type { WireCluster } from "@/lib/news/read";
import type { StoredCalendar } from "@/lib/market/calendar";

// Monday 30 Nov 2026, 19:00 Doha (16:00 UTC).
const NOW = Date.parse("2026-11-30T16:00:00Z");
let n = 0;
const s = (region: WireCluster["region"], iso: string, section = "markets") =>
  ({
    slug: `s${++n}`,
    title: `Story ${n}`,
    dek: null,
    region,
    section,
    sourceCount: 2,
    eventTime: iso,
  }) as WireCluster;

describe("wrap timing", () => {
  it("uses Doha dates and the 07:00 Doha cut-off", () => {
    expect(dohaDate(Date.parse("2026-11-30T22:00:00Z"))).toBe("2026-12-01");
    expect(new Date(lastMorningCutoff(NOW)).toISOString()).toBe(
      "2026-11-30T04:00:00.000Z",
    );
    expect(
      new Date(lastMorningCutoff(Date.parse("2026-11-30T02:00:00Z"))).toISOString(),
    ).toBe("2026-11-29T04:00:00.000Z");
  });

  it("weeks start on Sunday in Doha", () => {
    expect(weekStart(NOW)).toBe("2026-11-29");
  });
});

describe("evening wrap", () => {
  it("lists today's stories since the morning cut-off, and Gulf stories apart", () => {
    const wire = [
      s("GLOBAL", "2026-11-30T10:00:00Z"),
      s("QA", "2026-11-30T09:00:00Z"),
      s("AE", "2026-11-30T08:00:00Z"),
      s("GLOBAL", "2026-11-30T02:00:00Z"), // before the cut-off
      s("GLOBAL", "2026-11-30T11:00:00Z", "eureka"),
    ];
    const w = eveningWrapStories(wire, NOW);
    const all = [...w.today, ...w.gulf].map((x) => x.slug);
    expect(all).not.toContain("s4");
    expect(all).not.toContain("s5");
    expect(w.today.length).toBe(3);
  });
});

describe("weekly outlook", () => {
  const cal: StoredCalendar = {
    fetchedAt: "2026-11-30T10:00:00Z",
    source: "Finnhub",
    earnings: [
      { symbol: "AAPL", date: "2026-12-03" },
      { symbol: "MSFT", date: "2026-12-20" },
    ] as StoredCalendar["earnings"],
    ipos: [
      { name: "Acme", date: "2026-12-02" },
      { name: "Later", date: "2026-12-29" },
    ] as StoredCalendar["ipos"],
  };

  it("keeps only the next seven days of the stored calendar", () => {
    const o = weeklyOutlook([], cal, NOW);
    expect(o.earnings?.map((e) => e.symbol)).toEqual(["AAPL"]);
    expect(o.ipos?.map((i) => i.name)).toEqual(["Acme"]);
  });

  it("says nothing is stored rather than inventing a calendar", () => {
    const o = weeklyOutlook([], null, NOW);
    expect(o.earnings).toBeNull();
    expect(o.ipos).toBeNull();
  });
});
