import { describe, expect, it } from "vitest";
import { datesIn, validateAiText } from "./ai-validator";

const OIL_SOURCE = [
  "Oil Prices Decline for 5th Consecutive Day",
  "Tokyo, December 09 (QNA) - Oil prices continued their decline for the fifth consecutive day amid signs of improving supply.",
];
const OIL_MD = `Oil prices fell for a fifth straight session on Tuesday, as market participants noted signs that global supply may be easing pressure on the commodity. The decline was reported by the Qatar News Agency from Tokyo.

## The details

The latest drop in crude oil values continued a sequence of daily losses. Traders cited emerging indications that the flow of oil to the market is improving.

- Observers will likely monitor upcoming production reports.
- Inventory data is due next week.`;

describe("AI text validator (audit #12, #13)", () => {
  it("reads stated dates from source text", () => {
    const d = datesIn(OIL_SOURCE, 2026);
    expect(d.map((x) => x.toISOString().slice(0, 10))).toEqual(["2026-12-09"]);
    expect(datesIn(["On 9 Dec 2026 and 2026-12-01"], 2026)).toHaveLength(2);
  });

  it("removes unattributed voices and corrects the weekday from the source date", () => {
    const r = validateAiText({
      md: OIL_MD,
      sourceTexts: OIL_SOURCE,
      eventTime: "2026-12-09T09:59:00Z",
    });
    expect(r.md).not.toMatch(/market participants|Traders cited|Observers/);
    expect(r.md).not.toMatch(/Tuesday/);
    expect(r.md).toContain("The decline was reported by the Qatar News Agency");
    expect(r.md).toContain("## The details");
    expect(r.md).toContain("- Inventory data is due next week.");
    expect(r.removed).toHaveLength(3);
  });

  it("corrects a wrong weekday in a kept sentence", () => {
    const r = validateAiText({
      md: "Brent fell 2% on Tuesday in London.",
      sourceTexts: OIL_SOURCE,
      eventTime: "2026-12-09T09:59:00Z",
    });
    expect(r.md).toBe("Brent fell 2% on Wednesday in London.");
    expect(r.corrected).toEqual(["Tuesday → Wednesday"]);
  });

  it("keeps a weekday the sources name, and voices the sources quote", () => {
    const r = validateAiText({
      md: "Analysts said the deal closes on Monday.",
      sourceTexts: ["Deal to close Monday, analysts said"],
      eventTime: "2026-12-09T09:59:00Z",
    });
    expect(r.md).toBe("Analysts said the deal closes on Monday.");
    expect(r.removed).toEqual([]);
  });

  it("drops a weekday when the data names no single day", () => {
    const r = validateAiText({
      md: "Shares rose on Friday.",
      sourceTexts: ["Shares rise", "Dated December 08", "Dated December 09"],
    });
    expect(r.md).toBe("Shares rose.");
  });
});
