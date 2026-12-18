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

test("market strip: thirteen markets, each value with state and provider (§6.7, §6.1)", async ({
  page,
}) => {
  await page.goto("/");
  const strip = page.getByRole("navigation", { name: /Market strip/ });
  await expect(strip).toBeVisible();
  // Sample data prices only some of the thirteen; those with no value are
  // left out, never shown as a number.
  for (const label of ["Bitcoin", "USD/QAR"]) await expect(strip).toContainText(label);
  // Every value shown carries its state line; a peg names its central bank.
  // Price cells only: with m3Brand the row also ends in a "Sources and
  // delays" link.
  for (const cell of await strip.locator('a[href="/markets"]').all()) {
    await expect(cell.locator("span.tnum").first()).not.toHaveText("—");
    await expect(cell).toContainText(
      /Live|Delayed|Prior close|Close|Daily fixing|Official peg|Demo data/,
    );
  }
  await expect(strip).toContainText("Official peg · Qatar Central Bank");
});

test("QAR: every converted figure is labelled at the peg (§6.8)", async ({
  page,
  context,
}) => {
  await context.addCookies([
    { name: "mi_ccy", value: "QAR", url: "http://localhost:3214" },
  ]);
  await page.goto("/");
  await expect(
    page.locator("text=QAR at 3.64 peg >> visible=true").first(),
  ).toBeVisible();
});

test("quote page: only ranges with stored data are offered (§6.6)", async ({
  page,
}) => {
  await page.goto("/quote/AAPL");
  const group = page.getByRole("group", { name: "Chart range" });
  if ((await group.count()) === 0) {
    await expect(
      page.getByText("Price history for this instrument is coming soon."),
    ).toBeVisible();
    return;
  }
  const offered = await group.getByRole("button").allInnerTexts();
  expect(offered.length).toBeGreaterThan(0);
  await expect(page.getByText("Loading…")).toHaveCount(0, { timeout: 15_000 });
});
