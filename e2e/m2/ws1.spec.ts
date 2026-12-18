import { expect, test, type Page } from "@playwright/test";

/**
 * Mizaan 2.0 Workstream 1 acceptance (master prompt §4 and §11): the P1
 * defects of the 10 Dec 2026 audit stay fixed on the home, markets, article,
 * quote, screener, analysis and briefing pages, with NEXT_PUBLIC_FLAG_M2_WS1
 * on (playwright.m2.config.ts). Sample data (DEMO_MODE).
 */

/** Wording that must never reach a public page (§11). */
const INTERNAL = [
  /data job/i,
  /does not have yet/i,
  /\bTODO\b/,
  /lorem ipsum/i,
  /\bundefined\b/,
  /\bNaN\b/,
  /`/,
  /once its data feed/i,
  /Not available from Mizaan's current data sources/i,
];

async function noInternalText(page: Page) {
  const text = await page.locator("body").innerText();
  for (const re of INTERNAL) expect(text, `internal wording ${re}`).not.toMatch(re);
}

async function firstStory(page: Page): Promise<string> {
  await page.goto("/news");
  const href = await page
    .locator('a[href^="/news/"]')
    .evaluateAll((as) =>
      as
        .map((a) => a.getAttribute("href") ?? "")
        .find((h) => h.split("/").length === 3),
    );
  expect(href, "a story on the wire").toBeTruthy();
  return href as string;
}

test("home: no internal text, dated hero with year, one live list (#1, #3, #8)", async ({
  page,
}) => {
  await page.goto("/");
  await noInternalText(page);
  // #8: the hero date carries the year.
  await expect(page.locator("main [data-volatile]").first()).toHaveText(/\b20\d\d\b/);
  // #1: the live wire is one list, not a duplicated marquee track.
  const live = page.getByRole("region", { name: /Live news/ });
  if ((await live.count()) > 0)
    await expect(live.locator("[data-ticker-dup]")).toHaveCount(0);
  // #2: a market-move Breaking banner names its provider.
  const banner = page.locator('aside[aria-label="Breaking"]');
  if ((await banner.count()) > 0 && /latest move/.test(await banner.innerText()))
    await expect(banner).toContainText(/FRED|Finnhub|FMP|CoinGecko|Demo data/);
});

test("home: finance blocks carry no sport, science or culture (#4)", async ({
  page,
}) => {
  await page.goto("/");
  const top = page.locator("section", {
    has: page.getByRole("heading", { name: "Top stories" }),
  });
  if ((await top.count()) > 0) {
    const text = await top.first().innerText();
    expect(text).not.toMatch(/\b(Sports|Science|Culture|Health)\b\s*·?\s*\d+\s+source/);
  }
});

test("markets: no internal wording on any tab (#10, N5)", async ({ page }) => {
  await page.goto("/markets");
  await noInternalText(page);
  await page.goto("/");
  for (const tab of await page.getByRole("tab").all()) {
    await tab.click();
    await noInternalText(page);
  }
});

test("article: reaction chips name their source and time; no invented voices (#12, #13, #14)", async ({
  page,
}) => {
  const slug = await firstStory(page);
  await page.goto(slug);
  await noInternalText(page);
  const chips = page.locator('section[aria-labelledby="reaction-heading"] li');
  for (const chip of await chips.all()) await expect(chip).toContainText(/·|Demo data/);
  const body = page.locator("article").first();
  if ((await body.count()) > 0)
    await expect(body).not.toContainText(
      /\b(traders (said|cited)|analysts noted|market participants)\b/i,
    );
});

test("quote, screener, analysis, briefing: no internal wording (#15, #16, N5)", async ({
  page,
}) => {
  for (const path of ["/quote/AAPL", "/markets/screener", "/analysis", "/briefing"]) {
    const res = await page.goto(path);
    expect(res?.status(), path).toBeLessThan(400);
    await noInternalText(page);
  }
  // #15: the chart never stays on "Loading…".
  await page.goto("/quote/AAPL");
  await expect(page.getByText("Loading…")).toHaveCount(0, { timeout: 10_000 });
});

test("P2/P3: briefing archive, screener exclusions, distinct menus (#26, #27, #29)", async ({
  page,
}) => {
  await page.goto("/briefing");
  await expect(page.getByText("No briefings are available yet.")).toHaveCount(0);
  await page.goto("/markets/screener");
  await expect(page.getByText(/the rest are not listed/)).toHaveCount(0);
  await page.goto("/");
  const names = await page
    .locator("nav[aria-label]")
    .evaluateAll((ns) => ns.map((n) => n.getAttribute("aria-label")));
  expect(new Set(names).size, `nav labels: ${names.join(", ")}`).toBe(names.length);
});
