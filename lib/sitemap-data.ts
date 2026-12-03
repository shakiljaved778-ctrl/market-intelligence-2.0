import { REGION_PAGES, SECTOR_RAILS } from "@/content/home-rails";
import { listAnalyses } from "@/lib/news/analyses";
import { INSTRUMENTS } from "@/content/instruments";
import { flag } from "@/lib/flags";
import { SERIES } from "@/lib/economy/series";
import { allSections, readWire } from "@/lib/news/read";
import { listRecaps } from "@/lib/narrative/read";
import { getQuotes } from "@/lib/market/service";
import { GCC_EXCHANGES } from "@/content/gcc-companies";
import { SITE_URL as SITE } from "@/lib/site";

/**
 * Sitemap data (§6 SEO). Served as a sitemap index at /sitemap.xml pointing to
 * the child sitemaps at /sitemaps/<name>.xml. Kept as plain route handlers (not
 * the Next metadata `generateSitemaps`, which does not serve a usable index at
 * /sitemap.xml). Ready to split a child further past the 45,000-URL limit.
 */
export const SITEMAP_NAMES = ["pages", "news-articles", "quotes", "recaps"] as const;
export type SitemapName = (typeof SITEMAP_NAMES)[number];

export interface UrlEntry {
  loc: string;
  lastmod: string;
}

export function isSitemapName(x: string): x is SitemapName {
  return (SITEMAP_NAMES as readonly string[]).includes(x);
}

export async function sitemapUrls(name: SitemapName): Promise<UrlEntry[]> {
  const now = new Date().toISOString();

  if (name === "pages") {
    const staticRoutes = [
      "",
      "/markets",
      "/markets/screener",
      "/news",
      "/sections",
      "/economy",
      "/economy/calendar",
      "/methodology",
      "/about",
      "/newsletter",
      "/briefing",
      "/editorial-policy",
      "/ai-disclosure",
      "/corrections",
      "/contact",
      "/author/shakil-javed",
      "/terms",
      "/privacy",
      // Listed only while its feature flag is on (it 404s otherwise).
      ...(flag("deals") ? ["/deals"] : []),
      ...(flag("calendar") ? ["/calendar"] : []),
      // v3 Phase 2 data pages (404 while dataV3 is off).
      ...(flag("dataV3")
        ? [
            "/data",
            "/data/economy",
            "/data/calendar",
            "/data/earnings",
            "/data/ipos",
            "/markets/gcc",
            "/markets/fx",
            "/markets/commodities",
            "/markets/rates",
            "/markets/crypto",
          ]
        : []),
      // Trust pages (global repositioning §8.1).
      "/editorial-standards",
      "/ai-methodology",
      "/data-sources",
      "/disclaimer",
      // Global repositioning pages (behind globalV2; 404 when it is off).
      ...(flag("globalV2")
        ? [
            "/analysis",
            "/briefing/evening",
            "/briefing/outlook",
            ...REGION_PAGES.map((r) => `/region/${r.id}`),
            ...SECTOR_RAILS.map((r) => `/sector/${r.id}`),
          ]
        : []),
    ].map((p) => ({ loc: `${SITE}${p}`, lastmod: now }));
    const series = SERIES.filter((s) => s.groups.includes("macro")).map((s) => ({
      loc: `${SITE}/economy/indicator/${encodeURIComponent(s.id)}`,
      lastmod: now,
    }));
    // The hidden "general" bucket is not a page worth indexing.
    const sections = allSections()
      .filter((s) => !s.hidden)
      .map((s) => ({
        loc: `${SITE}/news/section/${s.id}`,
        lastmod: now,
      }));
    const exchanges = GCC_EXCHANGES.map((e) => ({
      loc: `${SITE}/markets/${e.id}`,
      lastmod: now,
    }));
    return [...staticRoutes, ...series, ...sections, ...exchanges];
  }

  if (name === "news-articles") {
    const stories = (await readWire()).map((c) => ({
      loc: `${SITE}/news/${c.slug}`,
      lastmod: new Date(c.eventTime).toISOString(),
    }));
    // Published Mizaan Edge analysis pieces (global repositioning Phase 4).
    const pieces = flag("globalV2")
      ? (await listAnalyses(500)).map((a) => ({
          loc: `${SITE}/analysis/${a.slug}`,
          lastmod: a.createdAt,
        }))
      : [];
    return [...stories, ...pieces];
  }

  if (name === "quotes") {
    // Only quote pages that currently carry a real stored price.
    const priced = await getQuotes(INSTRUMENTS.map((i) => i.symbol));
    return INSTRUMENTS.filter((i) => priced.has(i.symbol)).map((i) => ({
      loc: `${SITE}/quote/${i.symbol}`,
      lastmod: now,
    }));
  }

  if (name === "recaps") {
    return (await listRecaps()).map((rec) => ({
      loc: `${SITE}/recap/${rec.slug}`,
      lastmod: now,
    }));
  }

  return [];
}
