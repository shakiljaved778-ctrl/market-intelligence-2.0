import { expect, test } from "@playwright/test";

/** Mizaan 2.0 Workstream 5 (master prompt §8.1): quote-page depth. Sample data. */

test("quote page: 52-week range, What moved it and peers", async ({ page }) => {
  await page.goto("/quote/AAPL");
  await expect(page.getByText("52-week range")).toBeVisible();
  const moved = page.locator("section[aria-labelledby='what-moved-heading']");
  await expect(moved).toContainText(/Apple.*\(AAPL\) (rose|fell|was unchanged)/);
  await expect(moved).toContainText("it does not claim a cause");
  const peers = page.locator("section[aria-labelledby='peers-heading'] li");
  expect(await peers.count()).toBeGreaterThan(0);
  // A peer is never the company itself.
  await expect(peers.filter({ hasText: /^AAPL\b/ })).toHaveCount(0);
});

test("homepage calendar: economic releases with a reader-facing empty state (§8.5)", async ({
  page,
}) => {
  await page.goto("/");
  const cal = page.locator("section[aria-labelledby='calendar-heading']");
  await expect(cal).toContainText("Economic releases · next 7 days");
  // Sample mode stores no release dates, so the empty state shows.
  await expect(cal).toContainText(
    /Official release dates coming soon|Rate decision|BLS|BEA/,
  );
});
