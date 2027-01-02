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

  it("the trim never cuts inside a list of names", () => {
    const out = trimHeadline(
      "FIFA U-17 World Cup: Japan, Serbia, Mali and Senegal Reach Round of 16",
    );
    expect(out).not.toBe("FIFA U-17 World Cup: Japan");
    expect(out).toContain("Serbia");
    expect(withinHeadlineLimit(out)).toBe(true);
    // A comma that starts a clause is still a natural break.
    expect(
      trimHeadline(
        "Federal Reserve Board finalizes FedNow intermediary rule, the Federal Reserve’s instant payments infrastructure",
      ),
    ).toBe("Federal Reserve Board finalizes FedNow intermediary rule");
  });

  it("the trim drops bracketed acronyms and the year before cutting words", () => {
    expect(
      trimHeadline(
        "Result of the Overnight Variable Rate Repo (VRR) auction held on November 30, 2026",
      ),
    ).toBe("Result of the Overnight Variable Rate Repo auction held on November 30");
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

describe("sentence case", () => {
  it("rejects a title-cased rewrite but keeps proper names", () => {
    const src = {
      title: "QNB Group Named Best Private Bank in the Middle East by Global Finance",
    };
    expect(
      shortHeadlineIssues(
        "QNB Group Named Best Private Bank Middle East Global Finance",
        src,
      ).join(),
    ).toContain("sentence case");
    expect(
      shortHeadlineIssues("QNB Group named best private bank in Middle East", src),
    ).toEqual([]);
  });
});

describe("what keeps similar stories distinct", () => {
  it("a short headline keeps the source's date and amount", () => {
    const rbi = {
      title:
        "RBI to conduct Second Overnight Variable Rate Repo (VRR) auction under LAF on November 30, 2026",
    };
    expect(
      shortHeadlineIssues("RBI to conduct second overnight VRR auction", rbi).join(),
    ).toContain("date");
    expect(
      shortHeadlineIssues(
        "RBI to hold second overnight VRR auction on November 30",
        rbi,
      ),
    ).toEqual([]);
    const auction = {
      title:
        "Underwriting Auction for sale of Government Securities for &#8377;33,000 crore on November 27, 2026",
    };
    expect(
      shortHeadlineIssues(
        "Underwriting auction for government securities on November 27",
        auction,
      ).join(),
    ).toContain("amount");
    expect(
      shortHeadlineIssues("₹33,000 crore securities auction on November 27", auction),
    ).toEqual([]);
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

describe("shortHeadlineIssues keeps a report a report (upgrade A7, 2 Jan 2027)", () => {
  const src = {
    title:
      "Oil Rises by 4 percent amid reports of potential new US strikes on Iran, traders watch supply",
  };
  it("rejects a short form that turns reported strikes into a fact", () => {
    expect(
      shortHeadlineIssues("Oil rises 4 percent amid US strikes on Iran", src),
    ).toContain("drops a word saying the event is reported or expected");
  });
  it("accepts one that keeps the hedge", () => {
    expect(
      shortHeadlineIssues(
        "Oil rises 4 percent on reports of possible US strikes on Iran",
        src,
      ),
    ).not.toContain("drops a word saying the event is reported or expected");
  });
  it("shows the trimmed source headline instead of the failing short form", () => {
    const shown = displayHeadline(src.title, {
      text: "Oil rises 4 percent amid US strikes on Iran",
      madeFor: src.title,
    });
    expect(shown.toLowerCase()).toContain("reports of potential");
  });
});
