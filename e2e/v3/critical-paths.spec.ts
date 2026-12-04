import { expect, test, type Page } from "@playwright/test";

/**
 * v3 critical paths (master prompt §13): home, article, quote page, video hub,
 * search and watchlist, with every v3 flag on (playwright.v3.config.ts). Each
 * project runs them at desktop or phone size, in light or dark theme.
 */

const isMobile = (page: Page) => (page.viewportSize()?.width ?? 1280) < 768;

/** No page may scroll sideways, and none may throw. */
async function healthy(page: Page, errors: string[]) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, "page scrolls sideways").toBeLessThanOrEqual(1);
  expect(errors, "page errors").toEqual([]);
}

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

async function firstStorySlug(page: Page): Promise<string> {
  await page.goto("/news");
  const href = await page
    .locator('a[href^="/news/"]')
    .evaluateAll((as) =>
      as
        .map((a) => a.getAttribute("href") ?? "")
        .find((h) => h.split("/").length === 3),
    );
  expect(href, "a story link on the wire").toBeTruthy();
  return href as string;
}

test("home: one h1, the markets bar, the region switcher", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(
    page.getByRole("navigation", { name: "Markets at a glance" }),
  ).toBeVisible();
  const region = page.getByRole("group", { name: "Homepage region" });
  await expect(region).toBeVisible();
  await region.getByRole("button", { name: "Qatar" }).click();
  await expect(region.getByRole("button", { name: "Qatar" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await healthy(page, errors);
});

test("article: breadcrumbs, how it was made, sources, save and share", async ({
  page,
}) => {
  const errors = collectErrors(page);
  const slug = await firstStorySlug(page);
  await page.goto(slug);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Breadcrumb" })).toContainText(
    "Home",
  );
  await expect(page.locator("#sources")).toBeVisible();
  const made = page.locator("details", { hasText: "How this was made" });
  if ((await made.count()) > 0) {
    await made.locator("summary").click();
    await expect(made).toContainText("Not reviewed by an editor");
  }
  const save = page.getByRole("button", { name: "Save", exact: true });
  await save.click();
  await expect(
    page.getByRole("button", { name: "Saved", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("link", { name: "WhatsApp" })).toHaveAttribute(
    "href",
    /^https:\/\/wa\.me\//,
  );
  // hreflang-ready alternates.
  await expect(page.locator('link[rel="alternate"][hreflang="x-default"]')).toHaveCount(
    1,
  );
  await healthy(page, errors);
});

test("quote page: price with its stamp, breadcrumbs, watch toggle", async ({
  page,
}) => {
  const errors = collectErrors(page);
  await page.goto("/quote/AAPL");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Apple");
  await expect(page.getByText("Demo data — not market data").first()).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Breadcrumb" })).toContainText(
    "Markets",
  );
  const watch = page.getByRole("button", { name: /Watch/ });
  await watch.click();
  await expect(watch).toHaveAttribute("aria-pressed", "true");
  await healthy(page, errors);
});

test("video hub opens", async ({ page }) => {
  const errors = collectErrors(page);
  const res = await page.goto("/videos");
  expect(res?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await healthy(page, errors);
});

test("search: the command palette finds data pages and My Mizaan", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/");
  if (isMobile(page)) {
    await page
      .getByRole("navigation", { name: "Primary (mobile)" })
      .getByRole("button", { name: "Search" })
      .click();
  } else {
    await page.keyboard.press("Control+k");
  }
  const box = page.getByPlaceholder(/Search instruments/);
  await expect(box).toBeVisible();
  await box.fill("rates");
  await expect(page.getByText("Rates and bonds")).toBeVisible();
  await box.fill("my mizaan");
  await expect(page.getByText(/My Mizaan/).first()).toBeVisible();
  await healthy(page, errors);
});

test("watchlist: a watched symbol shows on My Mizaan with its stored price", async ({
  page,
}) => {
  const errors = collectErrors(page);
  await page.goto("/quote/AAPL");
  await page.getByRole("button", { name: /Watch/ }).click();
  await page.goto("/my");
  await expect(
    page.getByRole("heading", { name: "Your watchlist", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "AAPL", exact: true })).toBeVisible();
  await expect(page.getByText("Demo data — not market data").first()).toBeVisible();
  if (isMobile(page)) {
    await expect(
      page.getByRole("navigation", { name: "Primary (mobile)" }).getByRole("link", {
        name: "Watchlist",
      }),
    ).toHaveAttribute("aria-current", "page");
  }
  await healthy(page, errors);
});

test("metadata is in <head>, before the page streams (seoV3)", async ({ page }) => {
  const slug = await firstStorySlug(page);
  for (const path of ["/", "/news", "/quote/AAPL", "/methodology", slug]) {
    const html = await (await page.request.get(path)).text();
    const body = html.indexOf("<body");
    const desc = html.indexOf('name="description"');
    expect(desc, `${path}: meta description in <head>`).toBeGreaterThan(-1);
    expect(desc, `${path}: meta description in <head>`).toBeLessThan(body);
    expect(html.indexOf("<title"), `${path}: <title> in <head>`).toBeLessThan(body);
  }
});
