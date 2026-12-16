import { instrumentBySymbol } from "@/content/instruments";
import { isGccRegion } from "@/lib/curation/region";
import { isFinancialSection, sectionMeta } from "@/lib/curation/section";

/**
 * Mizaan 2.0 image resolver (master prompt §7.1, NEXT_PUBLIC_FLAG_M2_WS4).
 * A READ-TIME layer over the covers the cluster job already stores: the job
 * and its Pexels searches are unchanged. In priority order:
 *
 *  1. CHART — a market or company story whose headline names its first
 *     linked instrument, and that instrument has stored daily history, gets
 *     that instrument's price chart with the story's date marked
 *     (/api/chart-image, drawn from stored closes).
 *  2. PHOTO — a stored licensed photo, only where it matches the story: a
 *     Gulf story's place photo, or a non-finance section's photo. A finance
 *     story elsewhere got its photo from a generic search ("stock market
 *     trading", "business finance city"), which is the banned kind — trading
 *     screens and anonymous skylines — so it is not used.
 *  3. STOCK — any other stored photo (owner decision, 2026-12-16: the drawn
 *     "Economy" / "Markets" covers that replaced these photos on finance
 *     stories outside the Gulf read as broken). A topic-matched photo
 *     (lib/news/topic-photo.ts), where one exists, should win over it.
 *  4. ART — the existing drawn section cover, only when no photo is stored.
 *
 * PURE.
 */
export type ImageKind = "chart" | "photo" | "stock" | "art";

export interface ResolvedImage {
  kind: ImageKind;
  /** Image URL; null for section art (drawn in the page). */
  src: string | null;
  alt: string;
  credit: { credit: string; creditUrl: string } | null;
}

export interface Resolvable {
  slug: string;
  title: string;
  section: string;
  region: string;
  tickers: string[];
  eventTime: string;
  imageUrl: string | null;
  imageCredit: { credit: string; creditUrl: string } | null;
}

/** Daily closes needed before a chart is drawn (the route draws ~6 months). */
export const CHART_MIN_BARS = 20;

/**
 * Words that mark a photo as generic. Applied to any photo description the
 * site holds (gallery photos carry Pexels' own alt text); stored covers have
 * none, so for them the section rule above decides.
 */
export const BANNED_PHOTO_TERMS = [
  "handshake",
  "shaking hands",
  "stock chart",
  "trading screen",
  "candlestick",
  "stock market data",
  "monitor with graph",
] as const;

export function bannedPhoto(description: string | null | undefined): boolean {
  const d = (description ?? "").toLowerCase();
  return BANNED_PHOTO_TERMS.some((t) => d.includes(t));
}

export function chartSrc(symbol: string, eventTime: string, section: string): string {
  const q = new URLSearchParams({
    symbol,
    event: eventTime.slice(0, 10),
    section,
  });
  return `/api/chart-image?${q.toString()}`;
}

const DATE = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const COMMON_FIRST = new Set([
  "bank",
  "general",
  "united",
  "american",
  "america",
  "international",
  "first",
  "global",
  "energy",
  "national",
  "royal",
  "british",
  "saudi",
  "qatar",
  "qatari",
  "emirates",
  "dubai",
  "china",
  "japan",
  "health",
  "digital",
  "real",
  "capital",
  "gold",
  "commercial",
  "industries",
  "gulf",
  "arab",
  "abu",
]);

const NAME_SUFFIX =
  /\b(inc|incorporated|corp|corporation|co|company|plc|ltd|limited|holdings?|group|n\.?v|s\.?a|ag|se|class [a-c])\b\.?/gi;

/** "Apple Inc." → "apple"; "JPMorgan Chase & Co." → "jpmorgan chase". */
export function coreName(name: string): string {
  return name
    .replace(NAME_SUFFIX, "")
    .replace(/[&,.()]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/**
 * PURE: the headline is about this instrument — it names the company (its
 * core name, or that name's first word when distinctive) or prints the
 * ticker. A story that only mentions the company in passing ("S&P 500 climbs
 * to a record high", tagged AAPL) does not get Apple's chart.
 */
export function namedInTitle(symbol: string, title: string): boolean {
  const t = ` ${title.toLowerCase().replace(/[^a-z0-9&]+/g, " ")} `;
  // The ticker as printed (case-sensitive): "NOW" the ticker, not "now".
  const esc = symbol.replace(/[.\-]/g, "\\$&");
  if (
    symbol.length >= 2 &&
    new RegExp(`(^|[^A-Za-z0-9])${esc}([^A-Za-z0-9]|$)`).test(title)
  )
    return true;
  const name = instrumentBySymbol(symbol)?.name;
  if (!name) return false;
  const core = coreName(name);
  if (core && t.includes(` ${core} `)) return true;
  // A distinctive first word stands for the company ("JPMorgan" for
  // "JPMorgan Chase"); a common one ("Bank" of America) does not.
  const first = core.split(" ")[0] ?? "";
  return first.length >= 4 && !COMMON_FIRST.has(first) && t.includes(` ${first} `);
}

export function resolveImage(
  c: Resolvable,
  /** Symbols with at least CHART_MIN_BARS stored daily closes. */
  charted: ReadonlySet<string>,
): ResolvedImage {
  const sym = c.tickers[0]?.toUpperCase();
  if (
    sym &&
    isFinancialSection(c.section) &&
    charted.has(sym) &&
    namedInTitle(sym, c.title)
  ) {
    const name = instrumentBySymbol(sym)?.name ?? sym;
    const day = DATE.format(new Date(c.eventTime));
    return {
      kind: "chart",
      src: chartSrc(sym, c.eventTime, c.section),
      alt: `Six-month price chart of ${name} (${sym}), ${day} marked: ${c.title}`,
      credit: null,
    };
  }
  const matched =
    c.imageUrl !== null && (!isFinancialSection(c.section) || isGccRegion(c.region));
  if (matched)
    return {
      kind: "photo",
      src: c.imageUrl,
      alt: `Illustrative photo (${sectionMeta(c.section).label}): ${c.title}`,
      credit: c.imageCredit,
    };
  if (c.imageUrl !== null)
    return {
      kind: "stock",
      src: c.imageUrl,
      alt: `Illustrative photo (${sectionMeta(c.section).label}): ${c.title}`,
      credit: c.imageCredit,
    };
  return {
    kind: "art",
    src: null,
    alt: `${sectionMeta(c.section).label} section illustration: ${c.title}`,
    credit: null,
  };
}
