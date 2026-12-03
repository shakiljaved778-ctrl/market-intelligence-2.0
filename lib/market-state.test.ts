import { describe, expect, it } from "vitest";
import { marketChipLabel, marketState, priceStateLabel } from "./market-state";

const at = (iso: string) => new Date(iso);

describe("marketState (v3 §5.3)", () => {
  it("Tokyo is on its lunch break at noon local time", () => {
    // 03:00 UTC = 12:00 JST, Thursday 3 Dec 2026.
    expect(marketState("TSE", at("2026-12-03T03:00:00Z")).state).toBe("lunch-break");
    expect(marketState("TSE", at("2026-12-03T01:00:00Z")).state).toBe("open");
  });

  it("US: pre-market, open, after hours, then closed", () => {
    expect(marketState("NYSE", at("2026-12-03T13:00:00Z")).state).toBe("pre-market");
    expect(marketState("NYSE", at("2026-12-03T16:00:00Z")).state).toBe("open");
    // 16:30 New York.
    expect(marketState("NYSE", at("2026-12-03T21:30:00Z")).state).toBe("after-hours");
    // 20:30 New York.
    expect(marketState("NYSE", at("2026-12-04T01:30:00Z")).state).toBe("closed");
  });

  it("a full-day holiday is a holiday, named", () => {
    const s = marketState("NYSE", at("2026-12-25T16:00:00Z"));
    expect(s.state).toBe("holiday");
    expect(s.holiday).toBe("Christmas Day");
  });

  it("Gulf weekends differ: Doha is shut on Friday, Dubai on Sunday", () => {
    // Friday 4 Dec 2026, 08:00 UTC.
    expect(marketState("QSE", at("2026-12-04T08:00:00Z")).state).toBe("closed");
    expect(marketState("DFM", at("2026-12-04T08:00:00Z")).state).toBe("open");
    // Sunday 6 Dec 2026, 08:00 UTC.
    expect(marketState("QSE", at("2026-12-06T08:00:00Z")).state).toBe("open");
    expect(marketState("DFM", at("2026-12-06T08:00:00Z")).state).toBe("closed");
  });

  it("crypto trades 24/7 and an unknown venue is never 'open'", () => {
    expect(marketState("CRYPTO", at("2026-12-06T08:00:00Z")).state).toBe("open");
    expect(marketState("NOPE", at("2026-12-03T16:00:00Z")).state).toBe("closed");
  });
});

describe("priceStateLabel: the label follows the market the price trades on", () => {
  it("L2: a US fund on the Asia tab reads 'At close' while Tokyo is open", () => {
    // 02:00 UTC 3 Dec = 11:00 JST (Tokyo open) and 21:00 New York on 2 Dec.
    const now = at("2026-12-03T02:00:00Z");
    expect(marketState("TSE", now).state).toBe("open");
    expect(priceStateLabel("NYSE", "2026-12-02T21:00:00Z", "delayed", now)).toBe(
      "At close",
    );
  });

  it("before the US open, a price is the last close", () => {
    expect(
      priceStateLabel(
        "NYSE",
        "2026-12-02T21:00:00Z",
        "delayed",
        at("2026-12-03T13:00:00Z"),
      ),
    ).toBe("Before the open · last close");
  });

  it("once the market opens, yesterday's price is not called live", () => {
    expect(
      priceStateLabel(
        "NYSE",
        "2026-12-02T21:00:00Z",
        "delayed",
        at("2026-12-03T15:00:00Z"),
      ),
    ).toBe("Previous close · no trade yet today");
    expect(
      priceStateLabel(
        "NYSE",
        "2026-12-03T14:55:00Z",
        "live",
        at("2026-12-03T15:00:00Z"),
      ),
    ).toBe("Live");
  });

  it("on a holiday the label says so", () => {
    expect(
      priceStateLabel(
        "NYSE",
        "2026-12-24T18:00:00Z",
        "delayed",
        at("2026-12-25T16:00:00Z"),
      ),
    ).toBe("Holiday (Christmas Day) · last close shown");
  });

  it("chips name their market", () => {
    expect(marketChipLabel("Tokyo")).toBe("Tokyo market");
  });
});
