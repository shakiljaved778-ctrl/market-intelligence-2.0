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
  // With m3Desks an empty calendar group is hidden (no "coming soon"), and a
  // calendar with nothing stored disappears.
  if ((await cal.count()) === 0) return;
  await expect(cal).not.toContainText(/data job|does not have yet/);
  // Sample mode stores no release dates: the releases group shows its empty
  // state (m3Desks off) or is hidden, leaving earnings and IPO dates.
  await expect(cal).toContainText(
    /Official release dates coming soon|Rate decision|BLS|BEA|Earnings|IPO/,
  );
});

test("screener: 52-week position column and CSV of the current view (§8.6)", async ({
  page,
  request,
}) => {
  await page.goto("/markets/screener");
  await expect(page.getByText("52-wk position").first()).toBeAttached();
  // With plans on (WS7) the CSV is a Pro feature: the paywall shows instead.
  if ((await page.getByText("CSV export is part of Mizaan Pro").count()) > 0) {
    const r = await request.get("/markets/screener/export.csv");
    expect(r.status()).toBe(403);
    return;
  }
  const link = page.getByRole("link", { name: "Download this view as CSV" });
  await expect(link).toBeVisible();
  const href = await link.getAttribute("href");
  const res = await request.get(href!);
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("text/csv");
  const csv = await res.text();
  expect(csv.split("\n")[0]).toBe(
    "symbol,name,exchange,sector,price_usd,change_pct,market_cap_usd,position_52w_pct,source,as_of",
  );
});

test("briefings: Evening Wrap entries carry no AI text (§8.7)", async ({ page }) => {
  await page.goto("/briefing/evening");
  await expect(page.getByRole("heading", { name: "Today’s stories" })).toBeVisible();
  await expect(page.getByText("AI-written summary · from cited sources")).toHaveCount(
    0,
  );
});

test("Ask Mizaan: refuses advice; answers with linked Mizaan stories (§8.4)", async ({
  page,
}) => {
  await page.goto("/quote/AAPL");
  const ask = page.locator("section[aria-labelledby='ask-heading']");
  await expect(ask).toBeVisible();
  await ask.getByLabel("Your question").fill("Should I buy Apple now?");
  await ask.getByRole("button", { name: "Ask" }).click();
  await expect(ask).toContainText("does not give personal investment advice");
  await ask.getByLabel("Your question").fill("Why did Apple shares move?");
  await ask.getByRole("button", { name: "Ask" }).click();
  await expect(ask).toContainText(
    /Mizaan's coverage that answers this|No Mizaan story covers this yet/,
  );
});
