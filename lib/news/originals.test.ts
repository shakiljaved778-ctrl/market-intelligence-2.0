import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const dbLatestOriginal = vi.fn();
vi.mock("@/lib/db/client", () => ({ isDbConfigured: () => true }));
vi.mock("@/lib/db/queries/originals", () => ({
  dbLatestOriginal: (...a: unknown[]) => dbLatestOriginal(...a),
  dbOriginalBySlug: vi.fn(),
}));

const {
  readLatestOriginal,
  __resetOriginalMemo,
  ORIGINAL_MEMO_MS,
  ORIGINAL_LAST_GOOD_MS,
} = await import("./originals");

const NOW = Date.parse("2026-12-01T10:00:00Z");
const original = {
  slug: "o1",
  title: "Global markets overview",
  dek: "Stocks and bonds",
  bodyMd: "Markets moved.",
  publishedAt: "2026-12-01T06:00:00Z",
  sources: [],
};

describe("the homepage's Mizaan Original", () => {
  beforeEach(() => {
    __resetOriginalMemo();
    dbLatestOriginal.mockReset();
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });
  afterEach(() => vi.useRealTimers());

  it("a failed read reuses the last good one instead of dropping the lead", async () => {
    dbLatestOriginal.mockResolvedValueOnce(original);
    expect((await readLatestOriginal(NOW))?.slug).toBe("o1");
    vi.setSystemTime(NOW + ORIGINAL_MEMO_MS + 1);
    dbLatestOriginal.mockRejectedValueOnce(new Error("read timed out"));
    expect((await readLatestOriginal(NOW))?.slug).toBe("o1");
  });

  it("a recent read is reused without a database call", async () => {
    dbLatestOriginal.mockResolvedValue(original);
    await readLatestOriginal(NOW);
    await readLatestOriginal(NOW);
    expect(dbLatestOriginal).toHaveBeenCalledTimes(1);
  });

  it("the remembered read expires, and the age rule still applies", async () => {
    dbLatestOriginal.mockResolvedValueOnce(original);
    await readLatestOriginal(NOW);
    vi.setSystemTime(NOW + ORIGINAL_LAST_GOOD_MS + 1);
    dbLatestOriginal.mockRejectedValueOnce(new Error("down"));
    expect(await readLatestOriginal(NOW)).toBeNull();
    __resetOriginalMemo();
    dbLatestOriginal.mockResolvedValueOnce(original);
    expect(await readLatestOriginal(NOW + 40 * 3_600_000)).toBeNull();
  });
});
