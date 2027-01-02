import Parser from "rss-parser";
import { loadSources, type SourceConfig } from "./config";
import { checkExclusion } from "./exclusions";
import {
  EDGAR_424B4_SOURCE,
  EDGAR_8K_SOURCE,
  EDGAR_USER_AGENT,
  EDGAR_XBRL_RSS_URL,
  dailyIndexUrl,
  edgarFilingItem,
  eightKText,
  filingHeaderUrl,
  filingIndexUrl,
  isFilingFeed,
  parse424B4,
  parseDailyIndex,
  parseFilingHeader,
  parseIndexRows,
  parseXbrlRss,
  type FilingEntry,
  type IndexRow,
} from "./edgar";
import { cacheGet, cachePut } from "@/lib/cache/swr";
import { largeCapByCik } from "@/content/us-large-caps";
import { evaluateQuality } from "./quality";
import { nonEnglishLanguage } from "./language";
import { classify } from "./classify";
import { scoreSections } from "./section";
import { isAllowed } from "./robots";
import { feedTimeout } from "./feed-timeout";
import {
  canonicalizeUrl,
  headlineHash,
  normalizeText,
  truncateDek,
  type NormalizedArticle,
} from "./normalize";

/**
 * Ingest (§9 Stage 1, §10). Pull each active feed, honour robots.txt INSIDE the
 * fetcher, normalise, and dedupe on canonical URL + headline hash. We store
 * headline, dek (≤40 words), link, timestamp and source — NEVER body text.
 */
const parser = new Parser({ timeout: 15000 });

export interface IngestResult {
  articles: NormalizedArticle[];
  perSource: Record<string, number>;
  skippedByRobots: number;
  /** Items dropped by the editorial exclusions (content/exclusions.yaml). */
  excluded: number;
  /** Upgrade audit A1: feeds read without error this run, and those that failed. */
  fetchedSources?: string[];
  failedSources?: string[];
}

/** Days of EDGAR daily indexes read per run (weekends have none). */
const EDGAR_INDEX_DAYS = 4;

export interface IngestOptions {
  /** Of these article URLs, the ones already stored (skips re-reading them). */
  knownUrls?: (urls: string[]) => Promise<Set<string>>;
}

/** Index files fetched this run: the EDGAR sources share them (5-minute memo). */
const indexMemo = new Map<string, { at: number; text: string | null }>();

/** The daily form indexes of the last EDGAR_INDEX_DAYS days that exist. */
async function dailyIndexes(source: SourceConfig): Promise<string[]> {
  const texts: string[] = [];
  for (let back = 0; back < EDGAR_INDEX_DAYS; back += 1) {
    const url = dailyIndexUrl(new Date(Date.now() - back * 86_400_000));
    const memo = indexMemo.get(url);
    if (memo && Date.now() - memo.at < 5 * 60_000) {
      if (memo.text !== null) texts.push(memo.text);
      continue;
    }
    if (!(await isAllowed(url))) continue;
    const res = await fetch(url, {
      headers: { "user-agent": EDGAR_USER_AGENT },
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
    if (res.status === 404 || res.status === 403) {
      indexMemo.set(url, { at: Date.now(), text: null }); // no index that day yet
      continue;
    }
    if (!res.ok) throw new Error(`${source.id}: HTTP ${res.status}`);
    const text = await res.text();
    indexMemo.set(url, { at: Date.now(), text });
    texts.push(text);
  }
  return texts;
}

/** Filing headers read per run at most (SEC fair access; ~150 ms apart). */
export const EIGHT_K_HEADERS_PER_RUN = 60;
const EIGHT_K_HEADER_TTL_S = 14 * 24 * 3600;
const headerKey = (accession: string) => `edgar:8k:items:${accession}`;

/**
 * S&P 500 8-Ks from the daily indexes (Wall Street sources, 2026-12-01). The
 * index lists form and company but not the 8-K's items, so each new filing's
 * small SGML header is read once (cached by accession number) for its items
 * and acceptance time. Filings already stored are skipped before any read.
 */
async function eightKFilings(
  texts: string[],
  opts: IngestOptions,
): Promise<FilingEntry[]> {
  const seen = new Set<string>();
  // The XBRL RSS feed first: today's filings, before the day's index exists.
  let latest: IndexRow[] = [];
  if (await isAllowed(EDGAR_XBRL_RSS_URL)) {
    const res = await fetch(EDGAR_XBRL_RSS_URL, {
      headers: { "user-agent": EDGAR_USER_AGENT },
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
    if (res.ok) latest = parseXbrlRss(await res.text());
  }
  const rows = [...latest, ...texts.flatMap(parseIndexRows)]
    .filter((r) => r.form === "8-K" && largeCapByCik(r.cik))
    .filter((r) => !seen.has(r.accession) && seen.add(r.accession))
    .sort((a, b) => b.date.localeCompare(a.date));
  const urls = rows.map((r) => filingIndexUrl(r.cik, r.accession));
  const known = opts.knownUrls ? await opts.knownUrls(urls) : new Set<string>();
  const out: FilingEntry[] = [];
  let reads = 0;
  for (const r of rows) {
    const url = filingIndexUrl(r.cik, r.accession);
    if (known.has(url)) continue;
    let header = await cacheGet<{ items: string[]; acceptedAt: string | null }>(
      headerKey(r.accession),
    );
    if (!header) {
      if (reads >= EIGHT_K_HEADERS_PER_RUN) continue;
      const hUrl = filingHeaderUrl(r.cik, r.accession);
      if (!(await isAllowed(hUrl))) continue;
      reads += 1;
      await new Promise((ok) => setTimeout(ok, 150));
      const res = await fetch(hUrl, {
        headers: { "user-agent": EDGAR_USER_AGENT },
        cache: "no-store",
        signal: AbortSignal.timeout(15_000),
      });
      // SEC throttling: stop reading for this run rather than retry.
      if (res.status === 403 || res.status === 429) break;
      if (!res.ok) continue;
      header = parseFilingHeader(await res.text());
      await cachePut(headerKey(r.accession), EIGHT_K_HEADER_TTL_S, header);
    }
    const co = largeCapByCik(r.cik);
    const text = co ? eightKText(co[1], co[0], header.items) : null;
    if (!text) continue;
    out.push({
      ...text,
      url,
      publishedAt:
        header.acceptedAt ??
        `${r.date.slice(0, 4)}-${r.date.slice(4, 6)}-${r.date.slice(6, 8)}T17:00:00Z`,
    });
  }
  if (reads > 0)
    console.log(`[ingest] ${EDGAR_8K_SOURCE}: read ${reads} filing headers`);
  return out;
}

/** EDGAR daily form indexes → articles (lib/curation/edgar.ts). */
async function fetchEdgarIndex(
  source: SourceConfig,
  opts: IngestOptions = {},
): Promise<NormalizedArticle[]> {
  const texts = await dailyIndexes(source);
  const filings =
    source.id === EDGAR_8K_SOURCE
      ? await eightKFilings(texts, opts)
      : source.id === EDGAR_424B4_SOURCE
        ? texts.flatMap(parse424B4)
        : texts.flatMap(parseDailyIndex);
  const out = filings.map((f): NormalizedArticle => {
    const headline = normalizeText(f.headline);
    return {
      sourceId: source.id,
      url: f.url,
      canonicalUrl: canonicalizeUrl(f.url),
      headline,
      dek: truncateDek(f.dek),
      publishedAt: f.publishedAt,
      author: null,
      rawHash: headlineHash(headline),
    };
  });
  return capNewest(out, source.max_items_per_run);
}

async function fetchFeed(
  source: SourceConfig,
  opts: IngestOptions = {},
): Promise<NormalizedArticle[]> {
  if (source.kind === "api" && isFilingFeed(source.id))
    return fetchEdgarIndex(source, opts);
  if (!(await isAllowed(source.feed_url))) return [];
  const res = await fetch(source.feed_url, {
    headers: { "user-agent": isFilingFeed(source.id) ? EDGAR_USER_AGENT : "MizaanBot" },
    cache: "no-store",
    ...feedTimeout(),
  });
  if (!res.ok) throw new Error(`${source.id}: HTTP ${res.status}`);
  const xml = await res.text();
  const feed = await parser.parseString(normalizeFeedXml(xml));

  const articles = feed.items
    // An item with no publication date is skipped: we never stamp a story with
    // the time we happened to fetch it (that made old documents look new).
    .filter((item) => item.title && item.link && (item.isoDate ?? item.pubDate))
    // EDGAR filing feeds: index lines become factual headlines; other forms
    // and amendments are skipped (lib/curation/edgar.ts).
    .flatMap((item) => {
      if (!isFilingFeed(source.id)) return [item];
      const filing = edgarFilingItem(item.title as string);
      return filing
        ? [{ ...item, title: filing.headline, contentSnippet: filing.dek }]
        : [];
    })
    .map((item): NormalizedArticle => {
      const url = item.link as string;
      const headline = normalizeText(item.title as string);
      // contentSnippet is the feed's short summary — we truncate to a dek and
      // never keep full body content (§10).
      const dek = truncateDek(item.contentSnippet ?? item.summary ?? null);
      return {
        sourceId: source.id,
        url,
        canonicalUrl: canonicalizeUrl(url),
        headline,
        dek,
        publishedAt: (item.isoDate ?? item.pubDate ?? "").toString(),
        author: item.creator ?? null,
        rawHash: headlineHash(headline),
      };
    })
    .filter((a) => Number.isFinite(Date.parse(a.publishedAt)));
  return capNewest(articles, source.max_items_per_run);
}

/** Keep only the `max` newest items of a feed (no cap when `max` is unset). */
/**
 * Some publishers (the Qatar News Agency among them) emit a valid RSS 2.0
 * document whose root `<rss>` element has no `version` attribute, which
 * rss-parser rejects. Treat a versionless `<rss>` root as 2.0. Nothing else in
 * the document is changed.
 */
export function normalizeFeedXml(xml: string): string {
  return xml.replace(/<rss(?![^>]*\bversion\s*=)(?=[\s>])/, '<rss version="2.0"');
}

export function capNewest(
  articles: NormalizedArticle[],
  max: number | undefined,
): NormalizedArticle[] {
  if (!max || articles.length <= max) return articles;
  return [...articles]
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
    .slice(0, max);
}

/** Deduplicate a batch on canonical URL and on the normalised-headline hash. */
export function dedupe(articles: NormalizedArticle[]): NormalizedArticle[] {
  const seenUrl = new Set<string>();
  const seenHash = new Set<string>();
  const out: NormalizedArticle[] = [];
  for (const a of articles) {
    if (seenUrl.has(a.canonicalUrl) || seenHash.has(a.rawHash)) continue;
    seenUrl.add(a.canonicalUrl);
    seenHash.add(a.rawHash);
    out.push(a);
  }
  return out;
}

/**
 * PURE (2026-11-28): does a headline read as a deal? True when it scores for a
 * deal section (Private Equity, Investment Banking, Venture) or carries a deal
 * topic (ipo, private_equity, mergers).
 */
export function isDealHeadline(headline: string): boolean {
  const c = classify(headline, null);
  if (c.topics.some((t) => DEAL_TOPIC_IDS.has(t))) return true;
  const scores = scoreSections({
    title: headline,
    topics: c.topics,
    tickers: c.tickers,
  });
  return DEAL_SECTION_IDS.some((id) => (scores.get(id) ?? 0) > 0);
}
const DEAL_TOPIC_IDS = new Set(["ipo", "private_equity", "mergers"]);
const DEAL_SECTION_IDS = ["privateequity", "ibanking", "venture"];

/** Apply a source's headline_only / deals_only rules to its fetched items. */
export function applySourceRules(
  source: Pick<SourceConfig, "headline_only" | "deals_only" | "exclude_titles">,
  items: NormalizedArticle[],
): NormalizedArticle[] {
  const skip = (source.exclude_titles ?? []).map((p) => new RegExp(p, "i"));
  return items
    .filter((a) => !source.deals_only || isDealHeadline(a.headline))
    .filter((a) => !skip.some((re) => re.test(a.headline)))
    .map((a) => (source.headline_only ? { ...a, dek: null } : a));
}

export async function ingestAll(
  sources = loadSources(),
  opts: IngestOptions = {},
): Promise<IngestResult> {
  const started = Date.now();
  const active = sources.filter(
    (s) => s.active && (s.kind === "rss" || (s.kind === "api" && isFilingFeed(s.id))),
  );
  const perSource: Record<string, number> = {};
  const failedSources: string[] = [];
  let skippedByRobots = 0;
  const collected: NormalizedArticle[] = [];

  for (const source of active) {
    try {
      if (!(await isAllowed(source.feed_url))) {
        skippedByRobots += 1;
        continue;
      }
      const items = applySourceRules(source, await fetchFeed(source, opts));
      perSource[source.id] = items.length;
      collected.push(...items);
    } catch (err) {
      // One bad feed must not stop the run, but it must be visible in the log.
      perSource[source.id] = 0;
      failedSources.push(source.id);
      console.warn(
        `[ingest] ${source.id} failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }
  console.log(`[ingest] items per source: ${JSON.stringify(perSource)}`);

  // Quality gate (Phase 2 §3/§4): drop seed-style headlines that name nothing
  // specific, but KEEP raw institutional titles — the summariser rewrites those
  // downstream into factual headlines. Every drop is logged.
  // Editorial exclusions (content/exclusions.yaml): no Qatar Central Bank
  // news and no Qatar politics — never stored. Every drop is logged.
  const regionOf = new Map(sources.map((s) => [s.id, s.region ?? null]));
  const tierOf = new Map(sources.map((s) => [s.id, s.tier]));
  let excluded = 0;
  let dropped = 0;
  let notEnglish = 0;
  const unique = dedupe(collected);
  const articles = unique.filter((a) => {
    // English only (owner decision, 2026-12-02): feeds also carry translated
    // copies of a release (lib/curation/language.ts). Every drop is logged.
    const lang = nonEnglishLanguage(`${a.headline} ${a.dek ?? ""}`);
    if (lang) {
      notEnglish += 1;
      console.log(`[ingest] not English (${lang}): "${a.headline}"`);
      return false;
    }
    const ex = checkExclusion({
      texts: [a.headline, a.dek],
      sourceRegion: regionOf.get(a.sourceId) ?? null,
    });
    if (ex.excluded) {
      excluded += 1;
      console.log(`[ingest] excluded (${ex.reason}): "${a.headline}"`);
      return false;
    }
    const q = evaluateQuality({
      headline: a.headline,
      dek: a.dek,
      tier: tierOf.get(a.sourceId) ?? null,
    });
    if (!q.ok && !q.needsRewrite) {
      dropped += 1;
      console.warn(
        `[ingest] dropped low-quality headline: "${a.headline}" (${q.reasons.join(",")})`,
      );
      return false;
    }
    return true;
  });

  console.log(`[ingest] excluded by editorial rules: ${excluded}`);
  // One structured line per run (brief §3.3), easy to grep in the runner logs.
  console.log(
    `[ingest] summary ${JSON.stringify({
      sourcesOk: active.length - failedSources.length - skippedByRobots,
      sourcesFailed: failedSources,
      skippedByRobots,
      itemsFetched: collected.length,
      duplicates: collected.length - unique.length,
      excluded,
      notEnglish,
      droppedLowQuality: dropped,
      kept: articles.length,
      durationMs: Date.now() - started,
    })}`,
  );
  return {
    articles,
    perSource,
    skippedByRobots,
    excluded,
    fetchedSources: Object.keys(perSource).filter((id) => !failedSources.includes(id)),
    failedSources,
  };
}
