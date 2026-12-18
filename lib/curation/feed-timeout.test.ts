import { afterEach, describe, expect, it, vi } from "vitest";
import { feedTimeout, feedTimeoutMs } from "./feed-timeout";

describe("feed time limit (N1, 10 Dec 2026)", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("defaults to 20 s and can be set or turned off", () => {
    vi.stubEnv("FEED_TIMEOUT_MS", "");
    expect(feedTimeoutMs()).toBe(20_000);
    expect(feedTimeout().signal).toBeInstanceOf(AbortSignal);
    vi.stubEnv("FEED_TIMEOUT_MS", "5000");
    expect(feedTimeoutMs()).toBe(5000);
    vi.stubEnv("FEED_TIMEOUT_MS", "0");
    expect(feedTimeout()).toEqual({});
    vi.stubEnv("FEED_TIMEOUT_MS", "nonsense");
    expect(feedTimeoutMs()).toBe(20_000);
  });
});
