import { describe, expect, it } from "vitest";
import {
  copiedRuns,
  hedges,
  parseAnalysis,
  sourceConflicts,
  ungroundedNames,
  unstatedConflicts,
  verifyAnalysis,
  type AnalysisMarketRow,
  type AnalysisReport,
} from "./verify";

const reports: AnalysisReport[] = [
  {
    title: "Fed cuts interest rates by 25 basis points",
    dek: "The Federal Reserve lowered its benchmark rate, citing slower inflation.",
    source: "Reuters",
    url: "https://example.com/a",
    publishedAt: "2026-11-30T18:00:00Z",
  },
  {
    title: "US central bank trims rates as inflation eases",
    dek: "Policymakers voted 10-2 for the cut.",
    source: "AP",
    url: "https://example.com/b",
    publishedAt: "2026-11-30T18:30:00Z",
  },
];
const market: AnalysisMarketRow[] = [
  {
    label: "Brent crude",
    value: "$74.20",
    change: "+$0.50",
    changePct: 0.68,
    stamp: "FRED · 28 Nov · daily",
  },
];
const ctx = {
  lens: "gulf" as const,
  reports,
  market,
  date: "2026-11-30T19:00:00Z",
  conflicts: [],
};

const GOOD = `# Federal Reserve lowers rates by 25 basis points
Takeaways:
- The Federal Reserve cut its benchmark rate by 25 basis points, Reuters reported.
- Policymakers voted 10-2 for the move, according to AP.
- Brent crude stood at $74.20 in the latest daily data.
## What happened
The Federal Reserve lowered its benchmark rate by 25 basis points, Reuters reported, pointing to slower inflation. AP said policymakers voted 10-2 in favour.
## Why it matters
A lower policy rate reduces borrowing costs across the dollar system, which is why rate decisions in Washington are followed closely by investors.
## Gulf impact
Gulf currencies are pegged to the US dollar, so central banks in the Gulf usually follow Fed moves, and local borrowing costs tend to move with them. Brent crude, the benchmark for Gulf oil revenue, stood at $74.20.
## What to watch next
The reports name no further dates; the next policy statement is not scheduled in them.
`;

describe("analysis verification", () => {
  it("a grounded, complete draft passes", () => {
    const v = verifyAnalysis(GOOD, ctx);
    expect(v.issues).toEqual([]);
    expect(v.parsed?.takeaways).toHaveLength(3);
  });

  it("an invented figure holds the piece", () => {
    const v = verifyAnalysis(GOOD.replace("10-2", "9-3"), ctx);
    expect(v.issues.some((i) => i.startsWith("figure 9"))).toBe(true);
  });

  it("an invented institution or name holds the piece", () => {
    const bad = GOOD.replace(
      "Brent crude, the benchmark",
      "The Qatar Investment Authority said Brent crude, the benchmark",
    );
    const v = verifyAnalysis(bad, ctx);
    expect(v.issues.some((i) => /Investment Authority/.test(i))).toBe(true);
  });

  it("a missing section or wrong takeaway count holds the piece", () => {
    const v = verifyAnalysis(
      GOOD.replace(/## Gulf impact[\s\S]*?## What/, "## What"),
      ctx,
    );
    expect(v.issues).toContain('missing section "Gulf impact"');
    const v2 = verifyAnalysis(GOOD.replace(/- Brent crude stood[^\n]*\n/, ""), ctx);
    expect(v2.issues.some((i) => i.startsWith("needs exactly 3 takeaways"))).toBe(true);
  });

  it("forecast sentences are dropped, not published", () => {
    const v = verifyAnalysis(
      GOOD.replace(
        "Brent crude, the benchmark",
        "Markets are expected to rally. Brent crude, the benchmark",
      ),
      ctx,
    );
    expect(v.text).not.toContain("expected to rally");
    expect(v.issues).toEqual([]);
  });

  it("flags copied wording", () => {
    expect(
      copiedRuns(
        "It said the Federal Reserve lowered its benchmark rate citing slower inflation today.",
        reports,
      ).length,
    ).toBeGreaterThan(0);
  });

  it("an excluded Qatar topic holds the piece", () => {
    const v = verifyAnalysis(
      GOOD.replace(
        "## What to watch next",
        "Qatar's emir met ministers.\n## What to watch next",
      ),
      ctx,
    );
    expect(v.issues.some((i) => i.startsWith("excluded topic"))).toBe(true);
  });

  it("allows country and institution names the reports or allow-list contain", () => {
    expect(ungroundedNames("Saudi Arabia and the United States", "")).toEqual([]);
    expect(ungroundedNames("Goldman Sachs said", "")).toEqual(["Goldman Sachs"]);
  });

  it("headline capitals are checked word by word", () => {
    const ok = verifyAnalysis(
      GOOD.replace(
        "# Federal Reserve lowers rates by 25 basis points",
        "# Fed Cuts Benchmark Rate by 25 Basis Points",
      ),
      ctx,
    );
    expect(ok.issues).toEqual([]);
    const bad = verifyAnalysis(
      GOOD.replace(
        "# Federal Reserve lowers rates by 25 basis points",
        "# Goldman Sachs Sees Fed Cut",
      ),
      ctx,
    );
    expect(bad.issues.some((i) => i.startsWith("headline name"))).toBe(true);
  });

  it("an invented quote holds the piece", () => {
    const v = verifyAnalysis(
      GOOD.replace(
        "AP said policymakers voted 10-2 in favour.",
        'AP said the chair called it "a prudent step forward".',
      ),
      ctx,
    );
    expect(v.issues.some((i) => i.startsWith("quote"))).toBe(true);
  });

  it("hedged speculation is dropped, and an unrequested differences section too", () => {
    const v = verifyAnalysis(
      GOOD.replace(
        "Brent crude, the benchmark",
        "Rating agencies may view this favourably. Brent crude, the benchmark",
      ) + "\n## Where sources differ\nNo additional sources were provided.\n",
      ctx,
    );
    expect(v.text).not.toContain("Rating agencies");
    expect(v.text).not.toContain("Where sources differ");
    expect(v.issues).toEqual([]);
  });

  it("sentence-initial words and 'A and B' pairs are not invented names", () => {
    expect(ungroundedNames("Higher Brent prices followed.", "Brent crude")).toEqual([]);
    expect(
      ungroundedNames("Data from Finnhub and FRED.", "Finnhub · 1 Dec FRED · 24 Nov"),
    ).toEqual([]);
    expect(ungroundedNames("Data from Goldman Sachs and FRED.", "FRED")).toEqual([
      "Goldman Sachs",
    ]);
  });

  it("spelled-out data sources and dates are not invented names", () => {
    const withFred = [{ ...market[0]!, stamp: "FRED (EIA) · 24 Nov · daily" }];
    const v = verifyAnalysis(
      GOOD.replace(
        "stood at $74.20.",
        "stood at $74.20, according to Federal Reserve Economic Data. On 30 November the U.S. central bank acted.",
      ),
      { ...ctx, market: withFred },
    );
    expect(v.issues).toEqual([]);
  });

  it("a hedge word in the sources does not license a different hedge", () => {
    const facts = "Holders may be allowed to redeem early.";
    expect(hedges("Pegs may limit inflation.", facts)).toHaveLength(1);
    expect(hedges("Holders may be allowed to redeem.", facts)).toHaveLength(0);
  });

  it("parses the format", () => {
    const p = parseAnalysis(GOOD)!;
    expect(p.title).toBe("Federal Reserve lowers rates by 25 basis points");
    expect(Object.keys(p.sections)).toContain("What to watch next");
  });
});

describe("source conflicts", () => {
  const deal = (title: string, source: string): AnalysisReport => ({
    title,
    dek: null,
    source,
    url: "",
    publishedAt: "2026-11-30T00:00:00Z",
  });

  it("finds different headline figures from different sources", () => {
    const c = sourceConflicts([
      deal("Fund raises $2.5 billion", "Reuters"),
      deal("Fund closes $3 billion vehicle", "Bloomberg"),
    ]);
    expect(c).toHaveLength(1);
    expect(c[0]!.values.map((v) => v.source)).toEqual(["Reuters", "Bloomberg"]);
  });

  it("no conflict when sources agree", () => {
    expect(
      sourceConflicts([
        deal("Fund raises $2.5 billion", "A"),
        deal("$2.5 billion fund", "B"),
      ]),
    ).toEqual([]);
  });

  it("a piece that uses one side of a conflict alone is held", () => {
    const c = sourceConflicts([
      deal("Fund raises $2.5 billion", "Reuters"),
      deal("Fund closes $3 billion vehicle", "Bloomberg"),
    ]);
    expect(unstatedConflicts("The fund raised $2.5 billion.", c)).toHaveLength(1);
    expect(
      unstatedConflicts("Reuters put it at $2.5 billion; Bloomberg at $3 billion.", c),
    ).toEqual([]);
  });
});
