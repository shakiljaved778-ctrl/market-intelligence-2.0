import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * Every user agent gets page metadata in <head> (htmlLimitedBots matches all),
 * whatever seoV3 says (owner, 2026-12-18).
 */
async function loadConfig() {
  vi.resetModules();
  return (await import("../next.config")).default;
}

describe("next.config htmlLimitedBots", () => {
  afterEach(() => vi.unstubAllEnvs());

  for (const seo of ["", "1"])
    it(`matches every user agent (seoV3 ${seo ? "on" : "off"})`, async () => {
      vi.stubEnv("NEXT_PUBLIC_FLAG_SEO_V3", seo);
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
