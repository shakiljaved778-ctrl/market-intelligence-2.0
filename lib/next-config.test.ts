import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * seoV3: with the flag on, every user agent gets page metadata in <head>
 * (htmlLimitedBots matches all); with it off, Next's default applies.
 */
async function loadConfig() {
  vi.resetModules();
  return (await import("../next.config")).default;
}

describe("next.config htmlLimitedBots", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("is unset when seoV3 is off", async () => {
    vi.stubEnv("NEXT_PUBLIC_FLAG_SEO_V3", "");
    expect((await loadConfig()).htmlLimitedBots).toBeUndefined();
  });

  it("matches every user agent when seoV3 is on", async () => {
    vi.stubEnv("NEXT_PUBLIC_FLAG_SEO_V3", "1");
    const re = (await loadConfig()).htmlLimitedBots;
    expect(re).toBeInstanceOf(RegExp);
    for (const ua of [
      "Mozilla/5.0 (Linux; Android 11; moto g power (2022)) Chrome/119.0.0.0 Mobile Safari/537.36",
      "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
      "Mozilla/5.0 (compatible; DotBot/1.2)",
    ]) {
      expect(re?.test(ua)).toBe(true);
    }
  });
});
