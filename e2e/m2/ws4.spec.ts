import { expect, test } from "@playwright/test";

/** Mizaan 2.0 Workstream 4 (master prompt §7): imagery. Sample data. */

test("chart image: drawn from stored closes; bad input refused (§7.1)", async ({
  request,
}) => {
  const ok = await request.get(
    "/api/chart-image?symbol=AAPL&event=2026-12-01&section=markets",
  );
  expect(ok.status()).toBe(200);
  expect(ok.headers()["content-type"]).toContain("image/png");
  // A malformed symbol is refused. (With nothing stored the route returns
  // 404 — unit-tested; sample mode has candles for any symbol.)
  const bad = await request.get("/api/chart-image?symbol=%3Cscript%3E&section=markets");
  expect(bad.status()).toBe(400);
});

test("story lists: every cover is a named image (§7.2)", async ({ page }) => {
  await page.goto("/news/section/markets");
  const rows = page.locator("a.card[href^='/news/']");
  const n = await rows.count();
  expect(n).toBeGreaterThan(0);
  for (let i = 0; i < Math.min(n, 12); i++)
    await expect(rows.nth(i).locator("[role='img']").first()).toHaveAttribute(
      "aria-label",
      /\S/,
    );
});

test("story page: hero named; large image previews allowed (§7.2, §7.4)", async ({
  page,
}) => {
  await page.goto("/");
  const href = await page
    .locator("a[href^='/news/']:not([href^='/news/section'])")
    .first()
    .getAttribute("href");
  await page.goto(href!);
  await expect(page.locator("figure [role='img']").first()).toHaveAttribute(
    "aria-label",
    /\S/,
  );
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /max-image-preview:large/,
  );
});
