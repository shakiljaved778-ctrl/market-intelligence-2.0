import { describe, expect, it } from "vitest";
import { normaliseSaved, SAVED_MAX, toggledSaved } from "./saved";

const at = "2026-12-04T09:00:00.000Z";

describe("saved stories (v3 Phase 6 B1)", () => {
  it("keeps valid entries only, each slug once, capped", () => {
    expect(
      normaliseSaved([
        { slug: "fed-holds-rates-a1b2", title: " Fed holds ", savedAt: at },
        { slug: "fed-holds-rates-a1b2", title: "dup", savedAt: at },
        { slug: "../etc", title: "bad slug", savedAt: at },
        { slug: "no-title", title: "", savedAt: at },
        { slug: "bad-time", title: "x", savedAt: "yesterday" },
        "junk",
      ]),
    ).toEqual([{ slug: "fed-holds-rates-a1b2", title: "Fed holds", savedAt: at }]);
    const many = Array.from({ length: SAVED_MAX + 5 }, (_, i) => ({
      slug: `s-${i}`,
      title: `t${i}`,
      savedAt: at,
    }));
    expect(normaliseSaved(many)).toHaveLength(SAVED_MAX);
    expect(normaliseSaved({})).toEqual([]);
  });

  it("toggles a story in (newest first) and out", () => {
    const now = new Date(at);
    const one = toggledSaved([], { slug: "a-1", title: "A" }, now);
    expect(one).toEqual([{ slug: "a-1", title: "A", savedAt: at }]);
    const two = toggledSaved(one, { slug: "b-2", title: "B" }, now);
    expect(two.map((s) => s.slug)).toEqual(["b-2", "a-1"]);
    expect(
      toggledSaved(two, { slug: "a-1", title: "A" }, now).map((s) => s.slug),
    ).toEqual(["b-2"]);
  });
});
