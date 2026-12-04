import { describe, expect, it } from "vitest";
import { storiesToPing, updatedSentLog } from "./indexnow-plan";

const NOW = Date.parse("2026-12-04T12:00:00Z");
const at = (h: number) => new Date(NOW - h * 3_600_000).toISOString();

describe("IndexNow planner (v3 Phase 7B)", () => {
  it("sends recent stories once", () => {
    const wire = [
      { slug: "fresh", eventTime: at(0.5) },
      { slug: "older", eventTime: at(5) },
      { slug: "already", eventTime: at(1) },
      { slug: "bad-time", eventTime: "soon" },
    ];
    expect(storiesToPing(wire, { already: at(1) }, NOW)).toEqual(["fresh"]);
  });

  it("caps a run", () => {
    const wire = Array.from({ length: 10 }, (_, i) => ({
      slug: `s${i}`,
      eventTime: at(0.1),
    }));
    expect(storiesToPing(wire, {}, NOW, 2, 3)).toHaveLength(3);
  });

  it("remembers sent slugs for a week", () => {
    const log = updatedSentLog({ old: at(24 * 8), recent: at(24) }, ["new"], NOW);
    expect(Object.keys(log).sort()).toEqual(["new", "recent"]);
    expect(log.new).toBe(new Date(NOW).toISOString());
  });
});
