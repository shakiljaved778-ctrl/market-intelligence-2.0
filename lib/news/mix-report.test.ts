import { describe, expect, it } from "vitest";
import { mixReport, share, DASHBOARD_SLOTS } from "./mix-report";
import type { WireCluster } from "./read";

const NOW = Date.parse("2026-11-30T12:00:00Z");
let n = 0;
const s = (region: WireCluster["region"], hoursAgo: number) =>
  ({
    slug: `x${++n}`,
    title: "t",
    dek: null,
    region,
    section: "markets",
    eventTime: new Date(NOW - hoursAgo * 3_600_000).toISOString(),
  }) as WireCluster;

describe("mix dashboard report", () => {
  it("counts supply and the selection per window", () => {
    const wire = [s("GLOBAL", 1), s("GLOBAL", 2), s("QA", 3), s("GLOBAL", 30)];
    const r = mixReport(wire, NOW, 1);
    expect(r.supply.global).toBe(2);
    expect(r.supply.qatar).toBe(1);
    expect(r.actual.global + r.actual.qatar).toBe(3);
    expect(r.target.global).toBe(DASHBOARD_SLOTS / 2);
    expect(r.deviations.length).toBeGreaterThan(0);
  });

  it("seven days cover seven windows", () => {
    const r = mixReport([s("GLOBAL", 30), s("AE", 100)], NOW, 7);
    expect(r.supply.global).toBe(1);
    expect(r.supply.uae).toBe(1);
    expect(r.target.global).toBe((7 * DASHBOARD_SLOTS) / 2);
  });

  it("share is a percentage of the total", () => {
    expect(share({ global: 1, qatar: 1, uae: 0, saudi: 0, mena: 2 }, "mena")).toBe(50);
  });
});
