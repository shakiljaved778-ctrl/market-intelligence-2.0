import { expect, test } from "@playwright/test";

/**
 * Mizaan 2.0 Workstream 3 (master prompt §6.4): no Markets tab is blank, and
 * the Gulf pegs (KWD as a basket) are listed. Sample data (DEMO_MODE).
 */
test("markets now: 7 of 7 tabs carry content; GCC pegs listed (§6.4)", async ({
  page,
}) => {
  await page.goto("/");
  const tabs = page.getByRole("tab");
  await expect(tabs).toHaveCount(7);
  for (const tab of await tabs.all()) {
    await tab.click();
    const panel = page.getByRole("tabpanel").first();
    // Rows, or the reader-facing line when sample data has none (Commodities:
    // the demo store has no FRED oil series). Never a blank panel.
    await expect(
      panel.locator("ul.px-4 > li, p", { hasText: /\S/ }).first(),
      `${await tab.innerText()} tab`,
    ).toBeVisible();
  }
  await page.getByRole("tab", { name: "FX" }).click();
  const fx = page.getByRole("tabpanel").first();
  await expect(fx).toContainText("USD/BHD");
  await expect(fx).toContainText("USD/OMR");
  await expect(fx).toContainText("USD/KWD");
  await expect(fx).toContainText("Basket");
});
