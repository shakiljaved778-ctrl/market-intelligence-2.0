import { describe, expect, it } from "vitest";
import type { WireCluster } from "@/lib/news/read";
import { buildMorningIssue, issueMove } from "./newsletter-issue";

const NOW = Date.parse("2026-11-28T03:00:00Z");
let n = 0;
const story = (section: string, ageH: number, title = `${section} story`) =>
  ({
    slug: `${section}-${(n += 1)}`,
    title: `${title} ${n}`,
    dek: "A one-sentence description <b>with</b> markup.",
    section,
    sourceCount: 2,
    eventTime: new Date(NOW - ageH * 3_600_000).toISOString(),
  }) as WireCluster;

describe("Mizaan Morning issue", () => {
  it("takes the five strongest fresh stories, at most two per section", () => {
    const wire = [
      story("markets", 1),
      story("markets", 2),
      story("markets", 3),
      story("economy", 4),
      story("eureka", 1),
      story("world", 30),
      story("technology", 5),
      story("sports", 6),
    ];
    const issue = buildMorningIssue(wire, NOW, "https://www.mizaan.tech");
    expect(issue?.slugs.map((s) => s.split("-")[0])).toEqual([
      "markets",
      "markets",
      "economy",
      "technology",
      "sports",
    ]);
    expect(issue?.name).toBe("Mizaan Morning 2026-11-28");
    expect(issue?.text).toContain("https://www.mizaan.tech/news/markets-");
    expect(issue?.text).toContain("{{{RESEND_UNSUBSCRIBE_URL}}}");
    expect(issue?.html).not.toContain("<b>with</b>");
    expect(issue?.text).toContain("not investment advice");
  });

  it("sends nothing when fewer than three fresh stories exist", () => {
    expect(
      buildMorningIssue([story("markets", 1), story("world", 50)], NOW, "https://x"),
    ).toBeNull();
  });
});

describe("Morning issue markets table (v3 Phase 7B)", () => {
  const wire = [story("markets", 1), story("economy", 2), story("world", 3)];

  it("has no table when no markets are passed (flag off)", () => {
    const issue = buildMorningIssue(wire, NOW, "https://x");
    expect(issue?.html).not.toContain("<table");
    expect(issue?.text).not.toContain("Markets (latest stored values)");
  });

  it("renders each stored value with its move and stamp, escaped", () => {
    const issue = buildMorningIssue(wire, NOW, "https://x", [
      {
        label: "Brent crude",
        value: "$74.12",
        changePct: -0.514,
        stamp: "EIA · 3 Dec",
      },
      {
        label: "S&P 500 (via SPY ETF)",
        value: "$739.27",
        changePct: 0.06,
        stamp: null,
      },
      { label: "Gold", value: "$2,654.30", changePct: null, stamp: null },
    ]);
    expect(issue?.html).toContain("<table");
    expect(issue?.html).toContain("▼ −0.51%");
    expect(issue?.html).toContain("S&amp;P 500 (via SPY ETF)");
    expect(issue?.html).toContain("EIA · 3 Dec");
    expect(issue?.text).toContain("Brent crude: $74.12 ▼ −0.51% (EIA · 3 Dec)");
    expect(issue?.text).toContain("Gold: $2,654.30 —");
  });

  it("formats moves with glyph and sign", () => {
    expect(issueMove(0.564)).toBe("▲ +0.56%");
    expect(issueMove(-0.514)).toBe("▼ −0.51%");
    expect(issueMove(0)).toBe("– 0.00%");
    expect(issueMove(null)).toBe("—");
  });
});
