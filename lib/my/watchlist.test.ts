import { describe, expect, it } from "vitest";
import { normalise, toggled, WATCHLIST_MAX } from "./watchlist";

describe("watchlist (v3 Phase 6)", () => {
  it("normalises: upper case, each once, valid symbols only, capped", () => {
    expect(normalise(["aapl", "AAPL", "msft", 3, "<script>", "BRK.B"])).toEqual([
      "AAPL",
      "MSFT",
      "BRK.B",
    ]);
    expect(normalise(Array.from({ length: 30 }, (_, i) => `S${i}`))).toHaveLength(
      WATCHLIST_MAX,
    );
    expect(normalise("nope")).toEqual([]);
  });

  it("toggles a symbol in and out", () => {
    expect(toggled(["MSFT"], "aapl")).toEqual(["AAPL", "MSFT"]);
    expect(toggled(["AAPL", "MSFT"], "AAPL")).toEqual(["MSFT"]);
  });
});
