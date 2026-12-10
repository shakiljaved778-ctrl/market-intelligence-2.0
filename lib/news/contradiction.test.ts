import { describe, expect, it } from "vitest";
import {
  conflictingHeadline,
  contradicts,
  directionOf,
  speaksAbout,
} from "./contradiction";

describe("directionOf", () => {
  it("reads the direction a headline states", () => {
    expect(directionOf("Oil Prices Decline for 5th Consecutive Day")).toBe("down");
    expect(directionOf("Gold eases as Fed stance steadies, oil slips")).toBe("down");
    expect(directionOf("Brent climbs to two-week high")).toBe("up");
    expect(directionOf("Stocks rise then fall")).toBeNull();
    expect(directionOf("OPEC+ meets in Vienna")).toBeNull();
  });
});

describe("contradicts", () => {
  it("flags a move against the stated direction (audit #2, #14)", () => {
    expect(contradicts("Oil Prices Decline for 5th Consecutive Day", 6.48)).toBe(true);
    expect(contradicts("Oil Prices Decline for 5th Consecutive Day", -1.2)).toBe(false);
    expect(contradicts("Oil prices rise on supply worries", 0)).toBe(false);
    expect(contradicts("Oil prices rise", null)).toBe(false);
  });
});

describe("speaksAbout / conflictingHeadline", () => {
  it("matches headlines to the instrument", () => {
    expect(
      speaksAbout("Oil Prices Decline for 5th Consecutive Day", "Brent crude"),
    ).toBe(true);
    expect(speaksAbout("Apple unveils new iPhone", "Brent crude")).toBe(false);
    expect(speaksAbout("Wall Street stocks slide", "S&P 500 (via SPY)")).toBe(true);
  });
  it("returns the first conflicting headline about the instrument", () => {
    const h = [
      "SEC Charges 26 Individuals",
      "Oil Prices Decline for 5th Consecutive Day",
    ];
    expect(conflictingHeadline(h, "Brent crude", 6.48)).toBe(
      "Oil Prices Decline for 5th Consecutive Day",
    );
    expect(conflictingHeadline(h, "Brent crude", -2)).toBeNull();
    expect(conflictingHeadline(h, "Nasdaq 100 (via QQQ)", 3)).toBeNull();
  });
});
