import type { Metadata } from "next";
import { SITE as SITE_CONFIG } from "@/content/site.config";
import { SITE_URL } from "./site";
import { flag } from "./flags";
import { keyNumberParams, type KeyNumber } from "./og/key-number";
import { EDITOR, authorSameAs, authorUrl, type Author } from "./author";

/**
 * SEO helpers (Phase 3). One place for canonical URLs, the OG-image URL on our
 * existing /api/og design, and the JSON-LD builders so every page emits
 * consistent, valid structured data. Pure functions — unit-tested in seo.test.ts.
 */

/** Social profiles for Organization.sameAs — from content/site.config.ts. */
export const SOCIAL_LINKS: string[] = [
  SITE_CONFIG.social.linkedin,
  SITE_CONFIG.social.x,
  SITE_CONFIG.social.whatsappChannel,
].filter((u): u is string => Boolean(u));

const ORG_NAME = SITE_CONFIG.name;

/** Absolute canonical URL for a path: single host, no trailing slash, no query. */
export function canonical(path: string): string {
  const noQuery = path.split("?")[0] ?? path;
  const clean = noQuery.replace(/\/+$/, "");
  return `${SITE_URL}${clean}`;
}

/**
 * v3 Phase 7A (`seoV3`, brief §12.1 "hreflang ready for a future Arabic
 * edition"): the page's language alternates — English and the x-default,
 * both the canonical URL. An Arabic edition adds `ar` here once its pages
 * exist; no alternate is ever declared for a page that does not exist.
 * Empty while the flag is off.
 */
export function languageAlternates(path: string): {
  languages?: Record<string, string>;
} {
  if (!flag("seoV3")) return {};
  const url = canonical(path);
  return { languages: { en: url, "x-default": url } };
}

/** Metadata for a static page: title (templated with "| Mizaan"), description, canonical. */
export function pageMeta(path: string, title: string, description: string): Metadata {
  return {
    title,
    description,
    alternates: { canonical: canonical(path), ...languageAlternates(path) },
  };
}

/**
 * OG image URL rendered on the existing /api/og design. With `key` (v3 Phase
 * 7A, `seoV3`) the card also shows a stored market move and its mini chart.
 */
export function ogImage(
  title: string,
  kicker?: string,
  key?: KeyNumber | null,
  /** Mizaan 2.0 (§7.4): the section colour, "#rrggbb". */
  hue?: string,
): string {
  const q = new URLSearchParams({ title });
  if (kicker) q.set("kicker", kicker);
  if (hue && /^#[0-9a-f]{6}$/i.test(hue)) q.set("hue", hue);
  if (key) for (const [k, v] of Object.entries(keyNumberParams(key))) q.set(k, v);
  return `${SITE_URL}/api/og?${q.toString()}`;
}

export interface JsonLd {
  "@context": "https://schema.org";
  "@graph": Record<string, unknown>[];
}

export function organizationLd(): Record<string, unknown> {
  return {
    "@type": "Organization",
    "@id": `${SITE_URL}/#organization`,
    name: ORG_NAME,
    url: SITE_URL,
    logo: { "@type": "ImageObject", url: `${SITE_URL}/icon.svg` },
    description: SITE_CONFIG.socialDescription,
    email: EDITOR.email,
    publishingPrinciples: `${SITE_URL}/editorial-policy`,
    correctionsPolicy: `${SITE_URL}/corrections`,
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "editorial",
      email: EDITOR.email,
      url: `${SITE_URL}/contact`,
    },
    ...(SOCIAL_LINKS.length > 0 ? { sameAs: SOCIAL_LINKS } : {}),
  };
}

/** Person schema for the editor (author page + NewsArticle author/editor). */
export function personLd(a: Author = EDITOR): Record<string, unknown> {
  const sameAs = authorSameAs(a);
  return {
    "@type": "Person",
    "@id": `${authorUrl(a)}#person`,
    name: a.name,
    jobTitle: a.role,
    url: authorUrl(a),
    worksFor: { "@id": `${SITE_URL}/#organization` },
    ...(sameAs.length > 0 ? { sameAs } : {}),
  };
}

export function websiteLd(): Record<string, unknown> {
  return {
    "@type": "WebSite",
    "@id": `${SITE_URL}/#website`,
    name: ORG_NAME,
    url: SITE_URL,
    publisher: { "@id": `${SITE_URL}/#organization` },
    potentialAction: {
      "@type": "SearchAction",
      target: `${SITE_URL}/api/market/search?q={query}`,
      "query-input": "required name=query",
    },
  };
}

/** The site-wide graph (Organization + WebSite) for the root layout. */
export function siteLd(): JsonLd {
  return {
    "@context": "https://schema.org",
    "@graph": [organizationLd(), websiteLd()],
  };
}

export interface BreadcrumbItem {
  name: string;
  path: string;
}

export function breadcrumbLd(items: BreadcrumbItem[]): Record<string, unknown> {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      item: canonical(it.path),
    })),
  };
}

export interface NewsArticleInput {
  headline: string;
  description?: string | null;
  slug: string;
  datePublished: string;
  dateModified?: string;
  section: string;
  /** Source URLs the story is based on (isBasedOn). */
  sources?: string[];
  imageUrl?: string | null;
}

export function newsArticleLd(a: NewsArticleInput): Record<string, unknown> {
  const url = canonical(`/news/${a.slug}`);
  return {
    "@type": "NewsArticle",
    headline: a.headline,
    ...(a.description ? { description: a.description } : {}),
    datePublished: a.datePublished,
    dateModified: a.dateModified ?? a.datePublished,
    articleSection: a.section,
    url,
    mainEntityOfPage: url,
    isAccessibleForFree: true,
    // A chart image (Mizaan 2.0 §7.1) is a site path; structured data needs
    // an absolute URL.
    image: [
      a.imageUrl
        ? a.imageUrl.startsWith("/")
          ? `${SITE_URL}${a.imageUrl}`
          : a.imageUrl
        : ogImage(a.headline, a.section),
    ],
    author: { "@id": `${authorUrl()}#person` },
    editor: { "@id": `${authorUrl()}#person` },
    publisher: { "@id": `${SITE_URL}/#organization` },
    ...(a.sources && a.sources.length > 0 ? { isBasedOn: a.sources } : {}),
  };
}

/**
 * An AI-written analysis or overview (global repositioning §8.2): schema.org
 * AnalysisNewsArticle, a NewsArticle subtype, at its /analysis URL.
 */
export function analysisArticleLd(a: {
  headline: string;
  description?: string | null;
  path: string;
  datePublished: string;
  sources: string[];
  imageUrl?: string | null;
}): Record<string, unknown> {
  const url = canonical(a.path);
  return {
    "@type": ["NewsArticle", "AnalysisNewsArticle"],
    headline: a.headline,
    ...(a.description ? { description: a.description } : {}),
    datePublished: a.datePublished,
    dateModified: a.datePublished,
    articleSection: "Analysis",
    url,
    mainEntityOfPage: url,
    isAccessibleForFree: true,
    image: [a.imageUrl ?? ogImage(a.headline, "analysis")],
    author: { "@id": `${SITE_URL}/#organization` },
    publisher: { "@id": `${SITE_URL}/#organization` },
    ...(a.sources.length > 0 ? { isBasedOn: a.sources } : {}),
  };
}

export interface CorporationInput {
  name: string;
  ticker: string;
  url: string;
}

export function corporationLd(c: CorporationInput): Record<string, unknown> {
  return {
    "@type": "Corporation",
    name: c.name,
    tickerSymbol: c.ticker,
    url: c.url,
  };
}

/** Wrap one or more entities into a JSON-LD graph document. */
export function graph(...entities: Record<string, unknown>[]): JsonLd {
  return { "@context": "https://schema.org", "@graph": entities };
}
