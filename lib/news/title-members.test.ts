import { describe, expect, it } from "vitest";
import { titleMatchesMembers } from "./read";

describe("a story's title must be one of its own reports (upgrade audit 3.2.5)", () => {
  it("flags the FOMC-minutes title over a gold report", () => {
    expect(
      titleMatchesMembers(
        "Minutes of the Federal Open Market Committee, December 8-9, 2026",
        [{ headline: "Gold Holds Steady as Markets Await Fed Minutes" }],
      ),
    ).toBe(false);
  });
  it("accepts the same headline with different punctuation or case", () => {
    expect(
      titleMatchesMembers(
        "Minutes of the Federal Open Market Committee, December 8-9, 2026",
        [
          {
            headline:
              "Minutes of the Federal Open Market Committee — December 8–9, 2026",
          },
          { headline: "Fed minutes show…" },
        ],
      ),
    ).toBe(true);
  });
});
