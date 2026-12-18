import { describe, expect, it } from "vitest";
import { EVENTS, cleanProps, isEvent } from "./events";

describe("first-party analytics (m2 §10.7)", () => {
  it("knows exactly the master prompt's events", () => {
    expect(EVENTS).toHaveLength(12);
    expect(isEvent("page_view")).toBe(true);
    expect(isEvent("anything_else")).toBe(false);
  });

  it("keeps only short plain properties — no free text, no identifiers", () => {
    expect(
      cleanProps({
        path: "news",
        range: "1Y",
        email: "someone@example.com",
        note: "free text with spaces",
        "Bad Key": "x",
      }),
    ).toEqual({ path: "news", range: "1Y" });
  });
});
