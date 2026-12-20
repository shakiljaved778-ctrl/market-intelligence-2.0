import { expect, test } from "@playwright/test";

/** Mizaan 2.0 Workstream 6 (master prompt §9). Sample data. */

test("homepage follows the §9.4 order", async ({ page }) => {
  await page.goto("/");
  const order = [
    "Top stories",
    "Markets now",
    "Wall Street",
    "Mizaan Edge",
    "GCC desk",
    "Global desk",
    "Deals",
    "Calendar",
    "Sports",
    "The Morning Brief",
  ];
  const headings = (await page.locator("main h2").allInnerTexts()).map((t) => t.trim());
  const positions = order.map((h) => headings.indexOf(h)).filter((i) => i >= 0); // a block with no stories is not rendered
  // Sample data is small: since global-first (owner, 2026-12-20) its global
  // stories open Top stories instead of filling the Wall Street block.
  expect(positions.length).toBeGreaterThanOrEqual(4);
  expect(positions).toEqual([...positions].sort((a, b) => a - b));
});

test("every story card shows its time and source count (§9.5)", async ({ page }) => {
  await page.goto("/news/section/markets");
  const cards = page.locator("a.card[href^='/news/']");
  const n = await cards.count();
  expect(n).toBeGreaterThan(0);
  for (let i = 0; i < Math.min(n, 12); i++) {
    const text = await cards.nth(i).innerText();
    expect(text).toMatch(/\d+ sources?/);
    expect(text).toMatch(/ago|Explainer|just now/i);
  }
});

test("small notes meet AA contrast: no --ink-4 text (§9.6)", async ({ page }) => {
  await page.goto("/");
  const colours = await page.evaluate(() => {
    const root = getComputedStyle(document.documentElement);
    const ink3 = root.getPropertyValue("--ink-3").trim();
    const probe = document.createElement("span");
    probe.className = "text-ink-4";
    probe.textContent = "x";
    document.body.appendChild(probe);
    const got = getComputedStyle(probe).color;
    const ref = document.createElement("span");
    ref.style.color = ink3;
    document.body.appendChild(ref);
    return { got, want: getComputedStyle(ref).color };
  });
  expect(colours.got).toBe(colours.want);
});
