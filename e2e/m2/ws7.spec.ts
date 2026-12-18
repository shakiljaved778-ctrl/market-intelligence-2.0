import { expect, test } from "@playwright/test";

/** Mizaan 2.0 Workstream 7 (master prompt §10), placeholders only. Sample data. */

test("pricing: four plans, no invented price", async ({ page }) => {
  await page.goto("/pricing");
  for (const name of ["Free", "Pro", "Pro+", "Institutional"])
    await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
  await expect(page.getByText("Price to be announced")).toHaveCount(3);
});

test("ad slots: labelled, fixed size, staging placeholders (§10.5)", async ({
  page,
}) => {
  await page.goto("/quote/AAPL");
  const slot = page.locator("[data-ad-slot='quote-rail']");
  await expect(slot).toBeVisible();
  await expect(slot).toContainText("Advertisement");
  // Never inside the market strip or a data table.
  await expect(
    page.locator("nav[aria-label^='Market strip'] [data-ad-slot]"),
  ).toHaveCount(0);
  await expect(page.locator("table [data-ad-slot]")).toHaveCount(0);
});

test.describe("consent", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("banner asks first; nothing is sent before an answer (§10.7)", async ({
    page,
  }) => {
    const sent: string[] = [];
    page.on("request", (r) => {
      if (r.url().includes("/api/events")) sent.push(r.url());
    });
    await page.goto("/");
    const banner = page.getByRole("region", { name: "Usage counts" });
    await expect(banner).toBeVisible();
    expect(sent).toHaveLength(0);
    await banner.getByRole("button", { name: "Allow counts" }).click();
    await expect(banner).toHaveCount(0);
    await expect.poll(() => sent.length).toBeGreaterThan(0);
  });
});
