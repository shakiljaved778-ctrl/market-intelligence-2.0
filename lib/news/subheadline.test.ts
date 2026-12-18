import { describe, expect, it } from "vitest";
import {
  fitSubheadline,
  isShouting,
  moveLine,
  shortCompanyName,
  sentenceCaseHeadline,
  subheadline,
  whyItMattersOf,
} from "./subheadline";

const TITLE = "Brent climbs as supply fears return";

describe("subheadline (front page enhancement 4.3)", () => {
  it("takes the first sentence of the stored AI brief first", () => {
    const s = subheadline({
      title: TITLE,
      briefMd:
        "## What happened\n\nBrent crude rose for a third session as shipping disruptions in the Red Sea tightened supply into Europe and Asia. A second sentence.",
      dek: "Oil prices moved higher on Tuesday in thin holiday trading across most of the major exchanges worldwide.",
    });
    expect(s?.kind).toBe("brief");
    expect(s?.text).toMatch(/^Brent crude rose for a third session/);
    expect(s?.text).not.toMatch(/second sentence/);
  });

  it("drops brief sentences the validator rejects, then falls back to the summary", () => {
    const s = subheadline({
      title: TITLE,
      briefMd: "Traders said the rally could extend into next week on fresh buying.",
      sourceTexts: ["Brent climbs as supply fears return"],
      dek: "Doha, December 17 (QNA) - Brent crude futures rose more than 4 percent, adding to a three-day rise on supply concerns.",
    });
    expect(s?.kind).toBe("summary");
    expect(s?.text).toBe(
      "Brent crude futures rose more than 4 percent, adding to a three-day rise on supply concerns.",
    );
  });

  it("never repeats the headline", () => {
    expect(
      subheadline({
        title: "Brent climbs as supply fears return to the oil market this week",
        dek: "Brent climbs as supply fears return to the oil market this week.",
      }),
    ).toBeNull();
  });

  it("rejects lines under 12 words and cuts long ones to 24", () => {
    expect(fitSubheadline("Shares fell sharply today.")).toBeNull();
    const long =
      "The company said revenue rose 12 percent to $4.1 billion in the quarter, beating its own guidance, while margins narrowed as costs for new data centres climbed faster than expected.";
    const cut = fitSubheadline(long)!;
    expect(cut.split(/\s+/).length).toBeLessThanOrEqual(24);
    expect(cut.split(/\s+/).length).toBeGreaterThanOrEqual(12);
  });

  it("uses a computed line from stored data only when nothing else exists", () => {
    const s = subheadline({
      title: "AMD unveils new data-centre chips",
      dek: null,
      move: {
        name: "AMD",
        symbol: "AMD",
        changePct: 11.6,
        price: 214.3,
        currency: "USD",
        asOf: "2026-12-17T21:00:00Z",
      },
    });
    expect(s).toEqual({
      kind: "data",
      text: "AMD (AMD) shares rose 11.60% to $214.30 in the latest stored session, as of 17 Dec, from Mizaan's market data.",
    });
  });

  it("writes nothing rather than filler", () => {
    expect(subheadline({ title: TITLE, dek: null })).toBeNull();
    expect(
      moveLine({
        name: "X",
        symbol: "X",
        changePct: 0,
        price: 1,
        currency: "USD",
        asOf: "2026-12-17T21:00:00Z",
      }),
    ).toBeNull();
  });
});

describe("sentenceCaseHeadline", () => {
  it("re-cases a headline in full capitals, keeping names and abbreviations", () => {
    expect(isShouting("NVIDIA AND AMD SHARES SURGE AFTER US EXPORT DEAL")).toBe(true);
    expect(
      sentenceCaseHeadline(
        "NVIDIA AND AMD SHARES SURGE AFTER US EXPORT DEAL",
        ["Shares of Nvidia rose after Washington agreed a deal."],
        ["NVDA", "AMD"],
      ),
    ).toBe("Nvidia and AMD shares surge after US export deal");
  });

  it("leaves a normal headline unchanged", () => {
    const t = "Fed holds rates as US inflation cools";
    expect(isShouting(t)).toBe(false);
    expect(sentenceCaseHeadline(t)).toBe(t);
  });

  it("keeps figures in capitals", () => {
    expect(sentenceCaseHeadline("QNB REPORTS Q3 PROFIT OF QR4.2BN")).toBe(
      "QNB reports Q3 profit of QR4.2BN",
    );
  });
});

describe("shortCompanyName", () => {
  it("drops legal suffixes, including '& Co.'", () => {
    expect(shortCompanyName("JPMorgan Chase & Co.")).toBe("JPMorgan Chase");
    expect(shortCompanyName("Apple Inc.")).toBe("Apple");
    expect(shortCompanyName("Microsoft Corp.")).toBe("Microsoft");
    expect(shortCompanyName("Alphabet Inc. Class A")).toBe("Alphabet");
  });
});

describe("brief labels", () => {
  it("drops a leading label from the brief's first sentence", () => {
    const s = subheadline({
      title: "ECB monetary policy statement",
      briefMd:
        "Why it matters: The statement sets out the framework the euro area's central bank will use for monetary policy in the coming months.",
    });
    expect(s?.text).toMatch(/^The statement sets out/);
  });
});

describe("whyItMattersOf", () => {
  it("takes the brief's own closing line", () => {
    expect(
      whyItMattersOf({
        briefMd:
          "Oil rose for a third day.\n\n**Why it matters:** Higher crude prices lift Gulf budget revenues and petrochemical margins.",
      }),
    ).toBe("Higher crude prices lift Gulf budget revenues and petrochemical margins.");
    expect(whyItMattersOf({ briefMd: "No closing line here." })).toBeNull();
  });
});
