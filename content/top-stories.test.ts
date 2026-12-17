import { describe, expect, it } from "vitest";
import { isNoticeOnly } from "./top-stories";

describe("isNoticeOnly", () => {
  it("is true only when every source is an RBI or SEC notice feed", () => {
    expect(isNoticeOnly({ sourceIds: ["rbi-press"] })).toBe(true);
    expect(isNoticeOnly({ sourceIds: ["sec-press", "sec-statements"] })).toBe(true);
    expect(isNoticeOnly({ sourceIds: ["sec-press", "bbc-business"] })).toBe(false);
    // SEC EDGAR filings are company filings, not SEC notices.
    expect(isNoticeOnly({ sourceIds: ["sec-edgar-424b4"] })).toBe(false);
    expect(isNoticeOnly({ sourceIds: [] })).toBe(false);
  });
});

describe("central-bank speeches stay out of Top stories (owner, 2026-12-17)", () => {
  const cb = (title: string, sourceIds: string[]) => ({ title, sourceIds });

  it("leaves out speeches, interviews, transcripts and remarks", async () => {
    const { isCentralBankSpeech, keptOutOfTopStories } = await import("./top-stories");
    for (const c of [
      cb(
        "Transcript of the Governor's pooled broadcast interview given on 17 December",
        ["boe-news"],
      ),
      cb("Bowman, Introductory Remarks", ["fed-press"]),
      cb("Speech by Christine Lagarde at the European Parliament", ["ecb-press"]),
      cb("Powell testifies before the Senate Banking Committee", ["fed-press"]),
      cb("Anything from the speeches feed", ["fed-speeches"]),
    ])
      expect(keptOutOfTopStories(c)).toBe(true);
    expect(isCentralBankSpeech(cb("Bowman, Introductory Remarks", ["fed-press"]))).toBe(
      true,
    );
  });

  it("keeps rate decisions, other central-bank news and non-bank stories", async () => {
    const { keptOutOfTopStories } = await import("./top-stories");
    for (const c of [
      cb("Bank of England leaves interest rates on hold at 4%", ["boe-news"]),
      cb("Federal Reserve issues FOMC statement", ["fed-press"]),
      cb("ECB keeps key interest rates unchanged", ["ecb-press"]),
      // A speech also reported by an outlet is news: it stays.
      cb("Powell speech moves markets", ["fed-press", "bbc-business"]),
      cb("CEO interview: Ramp raises $3 billion", ["crunchbase-news"]),
    ])
      expect(keptOutOfTopStories(c)).toBe(false);
  });
});
