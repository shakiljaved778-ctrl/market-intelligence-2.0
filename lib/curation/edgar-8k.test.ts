import { describe, expect, it } from "vitest";
import {
  eightKText,
  filingHeaderUrl,
  filingIndexUrl,
  parse424B4,
  parseFilingHeader,
  parseIndexRows,
  parseXbrlRss,
} from "./edgar";
import { applySourceRules } from "./ingest";
import { largeCapByCik } from "@/content/us-large-caps";

// Shape of a real header (probe run 46603276256, Coinbase 8-K, 30 Nov 2026).
const HEADER = `<SEC-HEADER>0001679788-26-000125.hdr.sgml : 20261130
<ACCEPTANCE-DATETIME>20261130164633
<ACCESSION-NUMBER>0001679788-26-000125
<TYPE>8-K
<PUBLIC-DOCUMENT-COUNT>12
<PERIOD>20261130
<ITEMS>5.02
<ITEMS>9.01
<FILING-DATE>20261130
<FILER>
<COMPANY-DATA>
<CONFORMED-NAME>Coinbase Global, Inc.
<CIK>0001679788`;

describe("EDGAR 8-K headers", () => {
  it("reads the items and converts New York acceptance time to UTC", () => {
    const h = parseFilingHeader(HEADER);
    expect(h.items).toEqual(["5.02", "9.01"]);
    // 30 Nov is standard time (UTC−5): 16:46:33 ET = 21:46:33 UTC.
    expect(h.acceptedAt).toBe("2026-11-30T21:46:33.000Z");
  });

  it("uses daylight time in summer (UTC−4)", () => {
    const h = parseFilingHeader("<ACCEPTANCE-DATETIME>20260715160500\n<ITEMS>2.02");
    expect(h.acceptedAt).toBe("2026-07-15T20:05:00.000Z");
  });

  it("an earnings 8-K gets an earnings headline with the ticker; other items are named", () => {
    const t = eightKText("Apple Inc.", "AAPL", ["2.02", "5.02", "9.01"]);
    expect(t?.headline).toBe("Apple Inc. (AAPL) files earnings release with the SEC");
    expect(t?.dek).toContain(
      "Item 2.02: Results of Operations and Financial Condition",
    );
    expect(t?.dek).toContain("Item 5.02");
  });

  it("the most significant item leads; unreported items give no story", () => {
    expect(eightKText("Acme", "ACME", ["2.02", "2.01"])?.headline).toBe(
      "Acme (ACME) completes an acquisition or disposition of assets",
    );
    expect(eightKText("Acme", "ACME", ["8.01", "9.01"])).toBeNull();
    expect(eightKText("Acme", "ACME", ["7.01"])).toBeNull();
  });
});

describe("EDGAR index and feed rows", () => {
  const INDEX = [
    "8-K              Coinbase Global, Inc.                                        1679788     20261130    edgar/data/1679788/0001679788-26-000125.txt",
    "424B4            Uptrend Holdings Ltd                                         2046370     20261130    edgar/data/2046370/0001213900-26-125100.txt",
    "424B4/A          Someone Else Inc                                             1234567     20261130    edgar/data/1234567/0001213900-26-125101.txt",
  ].join("\n");

  it("parses every row with its accession number", () => {
    const rows = parseIndexRows(INDEX);
    expect(rows.map((r) => r.form)).toEqual(["8-K", "424B4", "424B4/A"]);
    expect(rows[0]).toMatchObject({ cik: 1679788, accession: "0001679788-26-000125" });
    expect(largeCapByCik(rows[0]!.cik)?.[0]).toBe("COIN");
  });

  it("424B4 rows become factual offering headlines; amendments are skipped", () => {
    const f = parse424B4(INDEX);
    expect(f).toHaveLength(1);
    expect(f[0]?.headline).toBe(
      "Uptrend Holdings Ltd files final prospectus for a US securities offering",
    );
    expect(f[0]?.url).toBe(filingIndexUrl(2046370, "0001213900-26-125100"));
  });

  it("filing URLs point at sec.gov Archives paths", () => {
    expect(filingHeaderUrl(1679788, "0001679788-26-000125")).toBe(
      "https://www.sec.gov/Archives/edgar/data/1679788/000167978826000125/0001679788-26-000125.hdr.sgml",
    );
  });

  it("reads the XBRL RSS feed's filings", () => {
    const xml = `<rss><channel><item><title>Coinbase Global, Inc. (0001679788) (Filer)</title>
      <edgar:xbrlFiling><edgar:companyName>Coinbase Global, Inc.</edgar:companyName>
      <edgar:formType>8-K</edgar:formType><edgar:filingDate>11/30/2026</edgar:filingDate>
      <edgar:cikNumber>0001679788</edgar:cikNumber>
      <edgar:accessionNumber>0001679788-26-000125</edgar:accessionNumber></edgar:xbrlFiling>
      </item><item><edgar:formType>8-K</edgar:formType></item></channel></rss>`;
    expect(parseXbrlRss(xml)).toEqual([
      {
        form: "8-K",
        company: "Coinbase Global, Inc.",
        cik: 1679788,
        date: "20261130",
        accession: "0001679788-26-000125",
      },
    ]);
  });
});

describe("source title exclusions", () => {
  it("drops the CBO's bill cost estimates and keeps its budget reports", () => {
    const a = (headline: string) => ({
      sourceId: "cbo-publications",
      url: `https://www.cbo.gov/${headline.length}`,
      canonicalUrl: "",
      headline,
      dek: null,
      publishedAt: "2026-11-30T12:00:00Z",
      author: null,
      rawHash: headline,
    });
    const kept = applySourceRules({ exclude_titles: ["^(H\\.R\\.|S\\.)\\s*\\d+"] }, [
      a("H.R. 10158, Automotive Act"),
      a("Monthly Budget Review: November 2026"),
    ]);
    expect(kept.map((k) => k.headline)).toEqual([
      "Monthly Budget Review: November 2026",
    ]);
  });
});
