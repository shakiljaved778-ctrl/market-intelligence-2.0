import { describe, expect, it } from "vitest";
import {
  briefFigureTrace,
  confidence,
  disagreements,
  keyNumbers,
  type PanelReport,
} from "./story-panel";

const r = (
  headline: string,
  sourceName: string,
  dek: string | null = null,
): PanelReport => ({
  headline,
  dek,
  sourceName,
  url: `https://example.com/${sourceName}`,
  publishedAt: "2026-12-03T10:00:00.000Z",
});

describe("story analysis panel (v3 Phase 4A)", () => {
  it("key numbers are figures the reports state, each with its source, once", () => {
    const n = keyNumbers([
      r(
        "Aramco raises $5 billion in bond sale",
        "Reuters",
        "Demand topped $20 billion, a 4.5% yield.",
      ),
      r("Aramco sells $5 billion of bonds", "Bloomberg"),
    ]);
    expect(n.map((x) => x.text)).toEqual(["$5 billion", "$20 billion", "4.5%"]);
    expect(n[0]!.source).toBe("Reuters");
    expect(n[0]!.context).toContain("Aramco");
  });

  it("disagreements: different sources, different headline figures", () => {
    const c = disagreements([
      r("Company raises $5 billion", "Reuters"),
      r("Company raises $6 billion", "Bloomberg"),
    ]);
    expect(c).toHaveLength(1);
    expect(c[0]!.values.map((v) => v.source)).toEqual(["Reuters", "Bloomberg"]);
  });

  it("confidence follows source count, official sources and agreement", () => {
    expect(confidence(["wire", "outlet", "outlet"], []).level).toBe("High");
    expect(confidence(["regulator", "wire"], []).level).toBe("High");
    expect(confidence(["wire", "outlet"], []).level).toBe("Medium");
    expect(confidence(["regulator"], []).level).toBe("Medium");
    expect(confidence(["outlet"], []).level).toBe("Low");
    const conflict = [{ kind: "usd" as const, values: [] }];
    const low = confidence(["wire", "outlet", "outlet"], conflict);
    expect(low.level).toBe("Low");
    expect(low.reason).toContain("disagree");
  });

  it("traces the brief's figures to the reports, ignoring headings", () => {
    const t = briefFigureTrace(
      "## Market context 2\nAramco raised $5 billion; shares rose 1.2%.",
      [r("Aramco raises $5 billion in bond sale", "Reuters")],
    );
    expect(t).toEqual({ total: 2, traced: 1 });
  });
});
