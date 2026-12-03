import { flag } from "@/lib/flags";
import { isFinancialSection } from "@/lib/curation/section";
import { geoTags, type Bucket } from "@/lib/news/mix";
import type { WireCluster } from "@/lib/news/read";

/**
 * Regional and sector groupings (global repositioning Phase 5, §7.1–7.2).
 * PRESENTATION ONLY: they group the existing ranked stories by their
 * deterministic geo tags (lib/news/mix.ts), sections and topics. No story,
 * section or URL changes; each grouping gets its own landing page
 * (/region/<id>, /sector/<id>) in addition to every existing page.
 */
export interface RegionRail {
  id: string;
  label: string;
  /** Mix bucket the rail shows (primary or secondary tag). */
  bucket: Bucket;
  /** Search-style description for the landing page. */
  blurb: string;
  /** Markets Now keys for the landing page's market strip. */
  marketKeys: string[];
}

export const REGION_RAILS: readonly RegionRail[] = [
  {
    id: "global",
    label: "Global",
    bucket: "global",
    blurb:
      "Global markets and finance news: the US, Europe and Asia, central banks and the world's largest companies.",
    marketKeys: ["SPY", "QQQ", "EWU", "EWJ", "BRENT", "US10Y", "EURUSD"],
  },
  {
    id: "qatar",
    label: "Qatar",
    bucket: "qatar",
    blurb:
      "Qatar business and markets news: the Qatar Stock Exchange, Qatari companies, banks, energy and the economy.",
    marketKeys: ["DSM", "USDQAR", "BRENT", "NATGAS"],
  },
  {
    id: "uae",
    label: "UAE",
    bucket: "uae",
    blurb:
      "UAE business and markets news: Abu Dhabi and Dubai markets, Emirati companies, banks, property and the economy.",
    marketKeys: ["ADI", "DFMGI", "USDAED", "BRENT"],
  },
  {
    id: "saudi",
    label: "Saudi Arabia",
    bucket: "saudi",
    blurb:
      "Saudi Arabia business and markets news: Tadawul, Saudi companies, Aramco, banks and the economy.",
    marketKeys: ["TASI", "USDSAR", "BRENT"],
  },
  {
    id: "middle-east",
    label: "Middle East",
    bucket: "mena",
    blurb:
      "Middle East business and markets news beyond Qatar, the UAE and Saudi Arabia: Kuwait, Oman, Bahrain, Egypt, Jordan and the wider region.",
    marketKeys: ["BRENT", "WTI"],
  },
];

/**
 * Region landing pages (/region/<id>): the five rails plus a GCC page that
 * gathers every Middle East bucket (global repositioning §8.2: "GCC markets
 * news"). The extra page has no homepage rail.
 */
export interface RegionPage {
  id: string;
  label: string;
  buckets: Bucket[];
  blurb: string;
  marketKeys: string[];
  /** Page title, written for search ("Qatar stock market and business news"). */
  title: string;
}

const PAGE_TITLES: Record<string, string> = {
  global: "Global markets and finance news",
  qatar: "Qatar stock market and business news",
  uae: "UAE stock market and business news",
  saudi: "Saudi stock market and business news",
  "middle-east": "Middle East markets and business news",
};

export const REGION_PAGES: readonly RegionPage[] = [
  ...REGION_RAILS.map((r) => ({
    id: r.id,
    label: r.label,
    buckets: [r.bucket],
    blurb: r.blurb,
    marketKeys: r.marketKeys,
    title: PAGE_TITLES[r.id] ?? r.label,
  })),
  {
    id: "gcc",
    label: "GCC",
    buckets: ["qatar", "uae", "saudi", "mena"],
    blurb:
      "GCC markets news: Qatar, Saudi Arabia, the UAE, Kuwait, Oman and Bahrain — exchanges, companies, banks, energy and the Gulf economies.",
    marketKeys: ["DSM", "TASI", "ADI", "DFMGI", "BRENT", "USDQAR"],
    title: "GCC markets news",
  },
];

export interface SectorRail {
  id: string;
  label: string;
  blurb: string;
  /** Link for "more" when an existing page already covers the sector. */
  href: string;
  match: (c: WireCluster) => boolean;
}

const text = (c: WireCluster) => `${c.title}\n${c.dek ?? ""}`;
const BANK_RE =
  /\b(banks?|banking|lenders?|insurers?|insurance|asset managers?|wealth managers?|brokerage|fintech|takaful)\b/i;
const COMMODITY_RE =
  /\b(oil|crude|brent|wti|opec\+?|natural gas|lng|gold|silver|copper|aluminium|aluminum|commodit(y|ies)|refin(ery|ing))\b/i;

export const SECTOR_RAILS: readonly SectorRail[] = [
  {
    id: "banking",
    label: "Banking & Finance",
    blurb:
      "Banks, insurers, asset managers and financial firms, worldwide and in the Gulf.",
    href: "/sector/banking",
    match: (c) =>
      isFinancialSection(c.section) &&
      BANK_RE.test(text(c)) &&
      !/central bank/i.test(c.title),
  },
  {
    id: "energy",
    label: "Energy & Commodities",
    blurb: "Oil, gas, LNG, metals and the companies that produce and trade them.",
    href: "/sector/energy",
    // v3 L4 (contentV3): the headline must name the commodity — a word in the
    // summary is not enough (an Australian politics story reached this rail).
    match: (c) =>
      flag("contentV3")
        ? COMMODITY_RE.test(c.sourceTitle ?? c.title) &&
          (c.topics.includes("energy") || isFinancialSection(c.section))
        : c.topics.includes("energy") ||
          (isFinancialSection(c.section) && COMMODITY_RE.test(text(c))),
  },
  {
    id: "companies",
    label: "Companies & Earnings",
    blurb:
      "Company results, guidance, mergers and corporate news for listed companies.",
    href: "/sector/companies",
    match: (c) =>
      c.topics.includes("earnings") ||
      c.topics.includes("mergers") ||
      (c.section === "markets" && c.tickers.length > 0),
  },
  {
    id: "economy",
    label: "Economy & Policy",
    blurb: "Central banks, inflation, jobs, growth and government economic policy.",
    href: "/sector/economy",
    match: (c) =>
      c.section === "economy" ||
      ["monetary_policy", "inflation", "employment"].some((t) => c.topics.includes(t)),
  },
  {
    id: "tech",
    label: "Tech & AI",
    blurb:
      "Technology companies, artificial intelligence, chips and the digital economy.",
    href: "/news/section/technology",
    match: (c) =>
      c.section === "technology" || c.topics.includes("artificial_intelligence"),
  },
];

/** PURE: does a story belong to a region (its primary or a secondary tag)? */
export function inRegion(c: WireCluster, bucket: Bucket): boolean {
  const g = geoTags(c);
  return g.primary === bucket || g.secondary.includes(bucket);
}
