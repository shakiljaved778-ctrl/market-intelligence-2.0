import { describe, expect, it } from "vitest";
import { explainImportance } from "@/lib/curation/rank";
import { importanceSummary } from "./score-text";

describe("importanceSummary (v3 L6)", () => {
  it("states each factor's points and the freshness factor, matching the score", () => {
    const now = new Date("2026-12-03T18:00:00Z");
    const b = explainImportance(
      {
        sourceCount: 2,
        sourceIds: ["sec-press", "reuters"],
        tickers: ["MS"],
        eventTime: "2026-12-03T12:00:00Z",
      },
      {
        tiers: { "sec-press": "regulator", reuters: "wire" },
        tickerMovePct: { MS: 2.5 },
        now,
      },
    );
    const text = importanceSummary(b, 2);
    expect(text).toContain(`Importance ${b.total}/100`);
    expect(text).toContain("independent sources");
    expect(text).toContain("(2 sources)");
    expect(text).toContain("market move");
    expect(text).toContain("(2.5%)");
    expect(text).toContain(`× ${b.recency.toFixed(2)}`);
    expect(text).not.toMatch(/reader|relevance/i);
  });
});
