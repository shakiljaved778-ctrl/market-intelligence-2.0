import { describe, expect, it } from "vitest";
import { storiesForWatchlist } from "./watchlist-news";

const story = (slug: string, tickers: string[]) => ({
  slug,
  title: slug,
  section: "markets",
  eventTime: new Date().toISOString(),
  sourceCount: 2,
  tickers,
});

describe("watchlist in the news (v3 Phase 6 B1)", () => {
  it("keeps wire order and names the matched symbols", () => {
    const wire = [
      story("a", ["MSFT"]),
      story("b", ["XOM"]),
      story("c", ["AAPL", "MSFT"]),
    ];
    const out = storiesForWatchlist(wire, ["aapl", "MSFT"]);
    expect(out.map((s) => s.slug)).toEqual(["a", "c"]);
    expect(out[1]?.matched).toEqual(["AAPL", "MSFT"]);
  });

  it("returns nothing for no match and respects the cap", () => {
    expect(storiesForWatchlist([story("a", ["XOM"])], ["AAPL"])).toEqual([]);
    const wire = Array.from({ length: 20 }, (_, i) => story(`s${i}`, ["AAPL"]));
    expect(storiesForWatchlist(wire, ["AAPL"], 3)).toHaveLength(3);
  });

  it("leaves out stories older than 14 days", () => {
    const now = new Date("2026-12-04T08:00:00Z");
    const old = { ...story("old", ["AAPL"]), eventTime: "2026-11-10T08:00:00Z" };
    const fresh = { ...story("fresh", ["AAPL"]), eventTime: "2026-12-01T08:00:00Z" };
    expect(
      storiesForWatchlist([old, fresh], ["AAPL"], 8, now).map((s) => s.slug),
    ).toEqual(["fresh"]);
  });
});
