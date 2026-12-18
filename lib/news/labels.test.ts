import { describe, expect, it } from "vitest";
import { edgeLensLabel, labelHolds } from "./labels";
import { checkedKind } from "./wall-street";
import type { WireCluster } from "./read";

const c = (title: string, dek: string | null = null) =>
  ({ title, sourceTitle: title, dek }) as unknown as WireCluster;

describe("label rule table (5.3) — the four audit mislabels (#5)", () => {
  it("an SEC enforcement action is Regulation, not Earnings", () => {
    const s = c(
      "SEC Charges 26 Individuals and 8 Foreign and U.S.-based Entities in Securities Fraud Schemes",
    );
    expect(labelHolds("earnings", s.title)).toBe(false);
    expect(checkedKind(s, "earnings")).toBe("regulation");
    expect(checkedKind(s, "company")).toBe("regulation");
  });

  it("a banking-directions notice is not a Big mover", () => {
    const s = c(
      "Directions under Section 35A read with Section 56 of the Banking Regulation Act, 1949",
    );
    expect(labelHolds("mover", s.title)).toBe(false);
    expect(checkedKind(s, "mover")).toBeNull();
  });

  it("a US troop withdrawal is not Fiscal policy", () => {
    const s = c("Donald Trump threatens to withdraw US troops from allied countries");
    expect(labelHolds("fiscal", s.title)).toBe(false);
    expect(checkedKind(s, "fiscal")).toBeNull();
  });

  it("keeps a label whose rule holds", () => {
    expect(checkedKind(c("Nvidia shares surge 8% after record quarter"), "mover")).toBe(
      "mover",
    );
    expect(
      checkedKind(
        c("Microsoft beats quarterly revenue estimates on cloud"),
        "earnings",
      ),
    ).toBe("earnings");
    expect(checkedKind(c("Congress passes stopgap spending bill"), "fiscal")).toBe(
      "fiscal",
    );
    expect(checkedKind(c("AdTech Holding Acquires Angle Agency"), "deal")).toBe("deal");
    // A company story with a big move but no price words is Company news.
    expect(checkedKind(c("Nvidia unveils new AI chip"), "mover")).toBe("company");
  });
});

describe("Mizaan Edge lens label (#16)", () => {
  it("shows Gulf impact only with a Gulf link", () => {
    expect(
      edgeLensLabel({
        lens: "gulf",
        title: "Gold eases as Fed stance steadies, oil slips",
      }),
    ).toBe("Gulf impact");
    expect(
      edgeLensLabel({
        lens: "gulf",
        title:
          "Azio Ai, Uptrend, Dollar General filings signal mixed U.S. market activity",
      }),
    ).toBe("Global lens");
    expect(
      edgeLensLabel({
        lens: "gulf",
        title: "Sovereign Gold Bond redemption, gold dip, FedNow rule shape markets",
      }),
    ).toBe("Global lens");
    expect(edgeLensLabel({ lens: "global", title: "Qatar's QNB raises capital" })).toBe(
      "Global lens",
    );
  });
});

describe("enforcement override does not catch market wording", () => {
  it("keeps 'oil settles higher' out of Regulation", () => {
    expect(
      checkedKind(c("Oil settles higher as US crude stocks fall"), "markets"),
    ).toBe("markets");
  });
});
