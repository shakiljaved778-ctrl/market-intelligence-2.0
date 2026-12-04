import { describe, expect, it } from "vitest";
import { isDeveloping, timeline } from "./live-page";

const NOW = Date.parse("2026-12-03T18:00:00Z");
const m = (hAgo: number, url = `u${hAgo}`) => ({
  publishedAt: new Date(NOW - hAgo * 3_600_000).toISOString(),
  url,
});

describe("live coverage (v3 Phase 3B)", () => {
  it("developing: three reports with the newest under six hours old", () => {
    expect(isDeveloping({ articleIds: [1] }, [m(1), m(3), m(5)], NOW)).toBe(true);
    expect(isDeveloping({ articleIds: [1] }, [m(1), m(3)], NOW)).toBe(false);
    expect(isDeveloping({ articleIds: [1] }, [m(7), m(8), m(9)], NOW)).toBe(false);
  });

  it("an editor's live flag makes any story developing", () => {
    expect(isDeveloping({ articleIds: [42] }, [m(30)], NOW, new Set([42]))).toBe(true);
  });

  it("timeline is newest first, each report once", () => {
    expect(timeline([m(5), m(1), m(3), m(1)]).map((x) => x.url)).toEqual([
      "u1",
      "u3",
      "u5",
    ]);
  });
});
