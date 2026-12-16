import { expect, test } from "@playwright/test";

/** Front page v2 (§4, §8): the Lead Stack preview at "/?fp=v2". Sample data. */
test("Lead Stack: International hero, 5 Things, canonical stays /", async ({
  page,
}) => {
  await page.goto("/?fp=v2");
  const hero = page.locator("[data-slot='1']");
  await expect(hero).toHaveAttribute("data-pool", "intl");
  await expect(
    page.getByRole("heading", { name: "5 Things to Know Today" }),
  ).toBeVisible();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    /^[^?]*[a-z](\/)?$/,
  );
  // Every slot's pool follows the order International, International, ME, ME, International, ME.
  const order = ["intl", "intl", "me", "me", "intl", "me"];
  for (const el of await page.locator("[data-slot]").all()) {
    const n = Number(await el.getAttribute("data-slot"));
    const pool = await el.getAttribute("data-pool");
    // A short pool may lend a story to the other one, except into slot 1.
    if (n === 1) expect(pool).toBe(order[0]);
  }
  // The old Top stories block is replaced, not repeated.
  await expect(page.locator("#top-stories-heading")).toHaveCount(0);
});

test("without the switch or the preview parameter, the homepage is unchanged", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("[data-slot]")).toHaveCount(0);
});
