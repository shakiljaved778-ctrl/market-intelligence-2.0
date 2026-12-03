import { describe, expect, it } from "vitest";
import { cardByline } from "./StoryCard";

describe("cardByline (v3 L9)", () => {
  it("labels AI only when AI wrote what is shown", () => {
    expect(cardByline({ aiAssisted: true, sourceCount: 4 })).toBe(
      "Mizaan AI Desk · AI-assisted · Built from 4 sources",
    );
    expect(cardByline({ aiAssisted: false, sourceCount: 1 })).toBe(
      "Mizaan Wire Desk · From 1 source",
    );
    expect(cardByline({ sourceCount: 2 })).not.toContain("AI");
  });
});
