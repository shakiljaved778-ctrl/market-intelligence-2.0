import { describe, expect, it } from "vitest";
import {
  HEADLINE_MAX_CHARS,
  HEADLINE_MAX_WORDS,
  dekRepeatsHeadline,
  displayHeadline,
  shortHeadlineIssues,
  trimHeadline,
  withinHeadlineLimit,
} from "./headline";

// Live examples, 2026-12-01 (the owner's screenshot and the feed audit).
const FED =
  "Federal Reserve Board finalizes rule that will allow U.S. banks and credit unions to use intermediaries to transfer funds through the FedNow® Service, the Federal Reserve’s instant payments infrastructure";
const CONVERSATION =
  "Social media’s AI chatbots can now shape our conversations – but researchers struggle to study what they are saying";

describe("headline rule", () => {
  it("short headlines pass unchanged", () => {
    expect(displayHeadline("Fed holds rates steady")).toBe("Fed holds rates steady");
  });

  it("every trimmed headline meets the rule and never ends on a connecting word", () => {
    for (const t of [FED, CONVERSATION]) {
      const out = trimHeadline(t);
      expect(withinHeadlineLimit(out), out).toBe(true);
      expect(out.split(/\s+/).length).toBeLessThanOrEqual(HEADLINE_MAX_WORDS);
      expect(out.length).toBeLessThanOrEqual(HEADLINE_MAX_CHARS);
      expect(out).not.toMatch(/\b(the|to|of|and|through)…?$/i);
      expect(out).not.toContain("®");
    }
  });

  it("a natural break is preferred over a mid-sentence cut", () => {
    expect(trimHeadline(CONVERSATION)).toBe(
      "Social media’s AI chatbots can now shape our conversations",
    );
  });

  it("a checked AI short headline is shown for a long source headline", () => {
    const short = {
      text: "Fed lets banks use intermediaries for FedNow payments",
      madeFor: FED,
    };
    expect(displayHeadline(FED, short)).toBe(short.text);
  });

  it("a short headline made for a different source headline is not used", () => {
    const short = {
      text: "Fed lets banks use intermediaries for FedNow payments",
      madeFor: "old title",
    };
    expect(displayHeadline(FED, short)).toBe(trimHeadline(FED));
  });
});

describe("AI short headline checks", () => {
  const src = { title: FED, dek: FED };

  it("accepts a grounded rewrite with the Fed and US short names", () => {
    expect(
      shortHeadlineIssues(
        "Fed lets US banks use intermediaries for FedNow payments",
        src,
      ),
    ).toEqual([]);
  });

  it("rejects new names, numbers, outcomes and over-long rewrites", () => {
    expect(
      shortHeadlineIssues("Fed and Treasury back FedNow payments", src).join(),
    ).toContain("Treasury");
    expect(shortHeadlineIssues("Fed lets 500 banks use FedNow", src).join()).toContain(
      "500",
    );
    expect(
      shortHeadlineIssues("Fed cuts rates as FedNow expands", src).join(),
    ).toContain("cuts");
    expect(shortHeadlineIssues(FED, src).join()).toContain("words");
    expect(shortHeadlineIssues("Will FedNow change banking?", src).join()).toContain(
      "question",
    );
  });
});

describe("summary line that repeats the headline", () => {
  it("is detected when the feed sends the title as the description", () => {
    expect(dekRepeatsHeadline(FED, FED)).toBe(true);
    expect(dekRepeatsHeadline(FED, `${FED}.`)).toBe(true);
    expect(
      dekRepeatsHeadline(
        "Fed holds rates",
        "Fed holds rates steady at its December meeting",
      ),
    ).toBe(true);
  });

  it("a real summary is kept", () => {
    expect(
      dekRepeatsHeadline(
        "US jobless claims decline again",
        "Weekly filings for unemployment benefits fell to their lowest level since September.",
      ),
    ).toBe(false);
    expect(dekRepeatsHeadline("Anything", null)).toBe(false);
  });
});
