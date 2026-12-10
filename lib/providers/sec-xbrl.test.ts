import { describe, expect, it } from "vitest";
import { parseAnnualFacts } from "./sec-xbrl";

const doc = {
  cik: 320193,
  entityName: "Apple Inc.",
  facts: {
    "us-gaap": {
      RevenueFromContractWithCustomerExcludingAssessedTax: {
        units: {
          USD: [
            { val: 383285e6, fy: 2023, form: "10-K", frame: "CY2023" },
            { val: 391035e6, fy: 2024, form: "10-K", frame: "CY2024" },
            // A quarter: not an annual frame, ignored.
            { val: 89498e6, fy: 2024, form: "10-Q", frame: "CY2024Q3" },
          ],
        },
      },
      GrossProfit: { units: { USD: [{ val: 180683e6, frame: "CY2024" }] } },
      OperatingIncomeLoss: { units: { USD: [{ val: 123216e6, frame: "CY2024" }] } },
      NetIncomeLoss: {
        units: {
          USD: [
            { val: 96995e6, frame: "CY2023" },
            { val: 93736e6, frame: "CY2024" },
          ],
        },
      },
      EarningsPerShareDiluted: {
        units: { "USD/shares": [{ val: 6.08, frame: "CY2024" }] },
      },
    },
  },
};

describe("SEC company facts (m2 §8.1)", () => {
  it("reads annual figures by calendar frame, newest first, with margins", () => {
    const f = parseAnnualFacts(doc, "aapl", 5, new Date("2026-12-10T00:00:00Z"))!;
    expect(f.symbol).toBe("AAPL");
    expect(f.cik).toBe("320193");
    expect(f.years.map((y) => y.year)).toEqual([2024, 2023]);
    const y = f.years[0]!;
    expect(y.revenue).toBe(391035e6);
    expect(y.epsDiluted).toBe(6.08);
    expect(y.netMargin).toBeCloseTo(93736 / 391035);
    expect(y.grossMargin).toBeCloseTo(180683 / 391035);
    // A year with no gross profit filed has no gross margin (never invented).
    expect(f.years[1]!.grossMargin).toBeNull();
  });

  it("returns null for a non-US-GAAP filer or a malformed document", () => {
    expect(
      parseAnnualFacts({ cik: 1, entityName: "X", facts: { "ifrs-full": {} } }, "X"),
    ).toBeNull();
    expect(parseAnnualFacts("nope", "X")).toBeNull();
  });
});
