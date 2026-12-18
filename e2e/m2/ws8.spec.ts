import { expect, test } from "@playwright/test";

/**
 * Mizaan 2.0 Workstream 8 (master prompt §11): SEO basics and a page smoke
 * list. Sample data, Mizaan 2.0 flags on (playwright.m2.config.ts).
 */

interface LdNode {
  "@type"?: string | string[];
  [k: string]: unknown;
}

async function jsonLd(page: import("@playwright/test").Page): Promise<LdNode[]> {
  const blocks = await page
    .locator('script[type="application/ld+json"]')
    .allTextContents();
  const out: LdNode[] = [];
  for (const b of blocks) {
    const v = JSON.parse(b) as LdNode | LdNode[] | { "@graph": LdNode[] };
    if (Array.isArray(v)) out.push(...v);
    else if ("@graph" in v && Array.isArray(v["@graph"])) out.push(...v["@graph"]);
    else out.push(v as LdNode);
  }
  return out;
}

const isType = (n: LdNode, t: string) =>
  Array.isArray(n["@type"]) ? n["@type"].includes(t) : n["@type"] === t;

test("smoke: the main pages answer and carry one h1", async ({ page }) => {
  await page.goto("/news");
  const story = await page
    .locator("a.card[href^='/news/']")
    .first()
    .getAttribute("href");
  for (const path of [
    "/",
    "/news",
    "/markets",
    story ?? "/news",
    "/quote/AAPL",
    "/markets/screener",
    "/analysis",
    "/briefing",
    "/pricing",
    "/account",
  ]) {
    const res = await page.goto(path);
    expect(res?.status(), path).toBe(200);
    await expect(page.locator("h1"), path).toHaveCount(1);
  }
});

test("story page: NewsArticle with the fields Google News reads, and a canonical URL", async ({
  page,
}) => {
  await page.goto("/news");
  const href = await page
    .locator("a.card[href^='/news/']")
    .first()
    .getAttribute("href");
  expect(href).toMatch(/^\/news\/[a-z0-9]+(-[a-z0-9]+)*$/);
  await page.goto(href ?? "/news");
  const article = (await jsonLd(page)).find((n) => isType(n, "NewsArticle"));
  expect(article, "NewsArticle JSON-LD").toBeTruthy();
  for (const key of [
    "headline",
    "datePublished",
    "dateModified",
    "author",
    "publisher",
    "image",
    "mainEntityOfPage",
  ])
    expect(article?.[key], key).toBeTruthy();
  expect(String(article?.headline).length).toBeLessThanOrEqual(110);
  const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
  expect(canonical).toMatch(new RegExp(`${href}$`));
});

test("homepage: Organization schema", async ({ page }) => {
  await page.goto("/");
  const nodes = await jsonLd(page);
  expect(
    nodes.some((n) => isType(n, "Organization") || isType(n, "NewsMediaOrganization")),
  ).toBe(true);
});

test("news sitemap: recent stories in the news namespace, clean slugs; robots lists it", async ({
  request,
}) => {
  const res = await request.get("/news-sitemap.xml");
  expect(res.status()).toBe(200);
  const xml = await res.text();
  expect(xml).toContain('xmlns:news="http://www.google.com/schemas/sitemap-news/0.9"');
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1] ?? "");
  for (const loc of locs)
    expect(loc).toMatch(/\/(news|analysis)\/[a-z0-9]+(-[a-z0-9]+)*$/);
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toMatch(/Sitemap: .*\/news-sitemap\.xml/);
  expect((await request.get("/sitemap.xml")).status()).toBe(200);
});
