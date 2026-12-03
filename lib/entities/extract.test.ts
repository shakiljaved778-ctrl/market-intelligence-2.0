import { describe, expect, it } from "vitest";
import { entityFromDictionaries, entitySlug, extractEntities } from "./extract";

describe("entity extraction (v3 Phase 3B)", () => {
  it("companies come from tickers, named from the instrument or S&P 500 list", () => {
    const e = extractEntities({
      headline: "Apple results",
      dek: null,
      entities: [],
      tickers: ["AAPL"],
    });
    expect(e).toContainEqual({
      slug: "aapl",
      name: "Apple Inc.",
      kind: "company",
      ticker: "AAPL",
    });
  });

  it("dictionary entities keep their kind; extras match whole words", () => {
    const e = extractEntities({
      headline: "Bank of Japan holds rates as copper rallies",
      dek: "The IMF warned on growth.",
      entities: ["Federal Reserve"],
      tickers: [],
    });
    const slugs = e.map((x) => x.slug);
    expect(slugs).toEqual(
      expect.arrayContaining([
        "federal-reserve",
        "bank-of-japan",
        "copper",
        "international-monetary-fund",
      ]),
    );
    expect(e.find((x) => x.slug === "federal-reserve")?.kind).toBe("central_bank");
  });

  it("short acronyms match case-sensitively ('uk' in a word is not the UK)", () => {
    const e = extractEntities({
      headline: "Duke of the ukulele club",
      dek: null,
      entities: [],
      tickers: [],
    });
    expect(e.map((x) => x.slug)).not.toContain("united-kingdom");
    const uk = extractEntities({
      headline: "UK inflation falls",
      dek: null,
      entities: [],
      tickers: [],
    });
    expect(uk.map((x) => x.slug)).toContain("united-kingdom");
  });

  it("an excluded name gets no entity and no page (editorial exclusions)", () => {
    const e = extractEntities({
      headline: "x",
      dek: null,
      entities: ["Qatar Central Bank"],
      tickers: [],
    });
    expect(e.map((x) => x.name)).not.toContain("Qatar Central Bank");
    expect(entityFromDictionaries(entitySlug("Qatar Central Bank"))).toBeNull();
  });

  it("entity pages resolve without a database", () => {
    expect(entityFromDictionaries("bank-of-japan")?.kind).toBe("central_bank");
    expect(entityFromDictionaries("msft")?.ticker).toBe("MSFT");
    expect(entityFromDictionaries("no-such-thing")).toBeNull();
  });
});
