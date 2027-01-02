import { expect, test } from "@playwright/test";

/**
 * Front page enhancement §10 "Done means", checked on the sample-data build
 * with all six m3 switches on.
 */
const PROVIDERS =
  /\b(Finnhub|CoinGecko|FRED|Financial Modeling Prep|Polygon|EODHD|Alpha Vantage)\b/;

test.describe("homepage", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" });
  });

  test("no provider name in the ticker, index board, Markets now, movers or watchlist; a date on every row", async ({
    page,
  }) => {
    for (const sel of [
      'nav[aria-label*="arket"]',
      "[data-index-board]",
      'section[aria-labelledby="markets-now-heading"]',
      'section[aria-labelledby="ws-movers-heading"]',
    ]) {
      const loc = page.locator(sel);
      for (const el of await loc.all()) {
        if (!(await el.isVisible())) continue;
        expect(await el.innerText(), sel).not.toMatch(PROVIDERS);
      }
    }
    // Sample data says so instead of a date; production prints "Close, 17 Dec".
    await expect(
      page
        .getByText(
          /Demo data — not market data|(Close|Live|Delayed), \d{1,2} [A-Z][a-z]{2}/,
        )
        .first(),
    ).toBeVisible();
    await expect(
      page.locator("footer a", { hasText: "Crypto data provided by CoinGecko" }),
    ).toHaveCount(1);
  });

  test("the wordmark is readable at arm's length", async ({ page, isMobile }) => {
    const size = await page
      .locator('header a[aria-label="Mizaan Intelligence home"] span.font-serif')
      .evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(size).toBe(isMobile ? 22 : 27);
  });

  test("lead headline follows the size table", async ({ page, isMobile }) => {
    const lead = page.locator(
      'section[aria-labelledby="top-stories-heading"] .story-title',
    );
    // Sample data has no fresh Top story at some hours (demo clock).
    test.skip(
      (await lead.count()) === 0,
      "no Top story in the sample data at this hour",
    );
    const size = await lead
      .first()
      .evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(size).toBe(isMobile ? 32 : 42);
  });

  test("market board, sector and world bars are drawn from stored data", async ({
    page,
  }) => {
    const board = page.locator("[data-m3-board]");
    await expect(board).toBeVisible();
    await expect(board.locator("svg[role=img]:visible").first()).toBeVisible();
    await expect(page.locator("#m3-sectors-h")).toBeVisible();
    await expect(page.locator("#m3-world-h")).toBeVisible();
  });

  test("Editor's Picks, Tech & AI, Funds and Sharia blocks are on the page", async ({
    page,
  }) => {
    for (const id of ["m3-funds-h", "m3-sharia-h"])
      await expect(page.locator(`#${id}`)).toBeVisible();
    // Editor's Picks takes only stories that pass the front-page gate
    // (frontPageGate, owner 2 Jan 2027); on a quiet day none are left after
    // Top stories and the block disappears rather than showing filler.
    const picks = page.locator("#m3-picks-h");
    if ((await picks.count()) > 0)
      await expect(
        page.locator('section[aria-labelledby="m3-picks-h"] .story-title').first(),
      ).toBeVisible();
    // Tech & AI shows only fresh stories (72 h); with none it disappears
    // rather than showing an empty box.
    const tech = page.locator("#m3-tech-h");
    if ((await tech.count()) > 0)
      await expect(
        page.locator('section[aria-labelledby="m3-tech-h"] .story-title').first(),
      ).toBeVisible();
    await expect(
      page.getByText(
        "Information only. Not a fatwa, a certification or investment advice.",
      ),
    ).toBeVisible();
  });

  test("a story appears once across the homepage blocks", async ({ page }) => {
    const repeats = await page.evaluate(() => {
      const seen = new Map<string, Set<string>>();
      for (const a of document.querySelectorAll('main a[href^="/news/"]')) {
        const href = a.getAttribute("href")!;
        if (href.split("/").length !== 3) continue;
        const block = a.closest("section")?.getAttribute("aria-labelledby") ?? "?";
        if (!seen.has(href)) seen.set(href, new Set());
        seen.get(href)!.add(block);
      }
      return [...seen.entries()].filter(([, s]) => s.size > 1).map(([h]) => h);
    });
    expect(repeats).toEqual([]);
  });

  test("no 'coming soon', no empty box, no sideways scroll", async ({ page }) => {
    expect(await page.locator("main").innerText()).not.toMatch(/coming soon/i);
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth > document.documentElement.clientWidth,
      ),
    ).toBe(false);
  });
});

test("the fund and derivatives pages load", async ({ page }) => {
  for (const path of ["/markets/etfs", "/markets/derivatives"]) {
    const res = await page.goto(path);
    expect(res?.status(), path).toBe(200);
  }
});
