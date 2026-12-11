import { describe, expect, it } from "vitest";
import { isAdviceQuestion, retrieve, type AskStory } from "./ask";

const story = (slug: string, title: string, tickers: string[] = []): AskStory => ({
  slug,
  title,
  dek: null,
  eventTime: "2026-12-10T10:00:00Z",
  sourceCount: 2,
  tickers,
  entities: [],
});

describe("Ask Mizaan (m2 §8.4)", () => {
  it("refuses personal investment advice and forecasts", () => {
    for (const q of [
      "Should I buy Apple?",
      "Is it a good time to invest in QNB?",
      "What is the price target for Aramco?",
      "Will oil go up next week?",
      "What should I do with my portfolio?",
      "Buy or sell Tesla now?",
    ])
      expect(isAdviceQuestion(q), q).toBe(true);
    for (const q of [
      "Why did Apple fall today?",
      "What did the Fed decide?",
      "Why did Apple sell its stake?",
      "What advice did the IMF give the Gulf?",
    ])
      expect(isAdviceQuestion(q), q).toBe(false);
  });

  it("answers only from matching Mizaan stories, the page's ticker first", () => {
    const stories = [
      story("a", "Apple shares fall on China sales", ["AAPL"]),
      story("b", "Fed holds rates steady"),
      story("c", "Apple supplier warns on margins"),
    ];
    expect(
      retrieve("why did apple fall", stories, { ticker: "AAPL" }).map((s) => s.slug),
    ).toEqual(["a", "c"]);
    expect(retrieve("copper mining in Chile", stories)).toEqual([]);
  });
});
