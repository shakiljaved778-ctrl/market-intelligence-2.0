import { describe, expect, it } from "vitest";
import { bannedPhoto, resolveImage, type Resolvable } from "./image-resolver";

const base: Resolvable = {
  slug: "s",
  title: "Apple shares slide after results",
  section: "markets",
  region: "GLOBAL",
  tickers: ["AAPL"],
  eventTime: "2026-12-09T14:00:00Z",
  imageUrl: "https://images.pexels.com/photos/1/trading.jpeg",
  imageCredit: { credit: "A", creditUrl: "https://pexels.com/a" },
};

describe("image resolver (m2 §7.1, §7.2)", () => {
  it("a market story with stored history gets its own chart, alt naming it", () => {
    const img = resolveImage(base, new Set(["AAPL"]));
    expect(img.kind).toBe("chart");
    expect(img.src).toBe(
      "/api/chart-image?symbol=AAPL&event=2026-12-09&section=markets",
    );
    expect(img.alt).toMatch(/price chart of Apple.*\(AAPL\), 9 Dec 2026 marked/);
    expect(img.credit).toBeNull();
  });

  it("a finance story without a chart keeps its stored photo, not drawn art", () => {
    const img = resolveImage(base, new Set());
    expect(img.kind).toBe("stock");
    expect(img.src).toBe(base.imageUrl);
    expect(img.credit?.credit).toBe("A");
    expect(img.alt).toMatch(/Illustrative photo \(Markets\): Apple shares slide/);
  });

  it("drawn section art only when no photo is stored", () => {
    const img = resolveImage({ ...base, imageUrl: null, imageCredit: null }, new Set());
    expect(img.kind).toBe("art");
    expect(img.src).toBeNull();
    expect(img.alt).toMatch(/section illustration: Apple shares slide/);
  });

  it("a Gulf finance story keeps its place photo with its credit", () => {
    const img = resolveImage({ ...base, region: "QA", tickers: [] }, new Set());
    expect(img.kind).toBe("photo");
    expect(img.credit?.credit).toBe("A");
  });

  it("a non-finance story keeps its section photo", () => {
    const img = resolveImage({ ...base, section: "sports", tickers: [] }, new Set());
    expect(img.kind).toBe("photo");
  });

  it("never charts a non-finance story, even with a ticker", () => {
    expect(resolveImage({ ...base, section: "science" }, new Set(["AAPL"])).kind).toBe(
      "photo",
    );
  });

  it("charts only an instrument the headline names", () => {
    const sp = {
      ...base,
      title: "S&P 500 climbs to a record high as rate-cut bets firm",
    };
    expect(resolveImage(sp, new Set(["AAPL"])).kind).toBe("stock");
    expect(
      resolveImage(
        { ...base, title: "AAPL falls 3% on weak iPhone sales" },
        new Set(["AAPL"]),
      ).kind,
    ).toBe("chart");
    expect(
      resolveImage(
        { ...base, tickers: ["JPM"], title: "JPMorgan raises its dividend" },
        new Set(["JPM"]),
      ).kind,
    ).toBe("chart");
  });

  it("does not take a common first word for the company", () => {
    expect(
      resolveImage(
        { ...base, tickers: ["BAC"], title: "Bank lending slows in November" },
        new Set(["BAC"]),
      ).kind,
    ).toBe("stock");
  });

  it("does not read a common word as a ticker", () => {
    expect(
      resolveImage(
        { ...base, tickers: ["NOW"], title: "Markets now expect two cuts" },
        new Set(["NOW"]),
      ).kind,
    ).toBe("stock");
  });

  it("flags generic stock photos by their description", () => {
    expect(bannedPhoto("Two businessmen handshake in office")).toBe(true);
    expect(bannedPhoto("Close-up of a trading screen with numbers")).toBe(true);
    expect(bannedPhoto("Doha skyline at dusk")).toBe(false);
  });
});
