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
