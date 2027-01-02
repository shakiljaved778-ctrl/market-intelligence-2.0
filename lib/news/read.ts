import { cache } from "react";
import { cacheGet, cachePut } from "@/lib/cache/swr";
import { EDITORIAL_ARTICLES, isEditorialCurrent } from "@/content/editorial";
import {
  assignFillers,
  FILLER_QUERIES,
  fillerKey,
  fillerPoolFor,
  type FillerPhoto,
} from "@/lib/news/filler";
import {
  eurekaArticles,
  eurekaBody,
  eurekaCoverKey,
  type ArticleBody,
  type RawArticle,
} from "@/lib/content/authored";
import { demo } from "@/lib/demo/fixtures";
import { isDemoMode } from "@/lib/demo/mode";
import { isDbConfigured } from "@/lib/db/client";
import { dbReadWire, dbReadWireBySlug, type DbWireRow } from "@/lib/db/queries/wire";
import { classify } from "@/lib/curation/classify";
import { cleanText } from "@/lib/curation/normalize";
import { HashEmbedder } from "@/lib/curation/embed";
import { demoNow, shiftFixtureDate } from "@/lib/demo/clock";
import { titleSimilarity, DEFAULT_JACCARD_THRESHOLD } from "@/lib/curation/dedupe";
import { nonEnglishLanguage, headlineLanguage } from "@/lib/curation/language";
import { confirmedTickers } from "@/lib/news/ticker-guard";
import { mergeSameEvents } from "@/lib/news/merge-events";
import {
  assignTopicPhotos,
  dropGenericPhotos,
  photoTopicFor,
  topicPoolKey,
  wantsTopicPhoto,
} from "@/lib/news/topic-photo";
import {
  CHART_MIN_BARS,
  resolveImage,
  type ImageKind,
} from "@/lib/news/image-resolver";
import { dekRepeatsHeadline, displayHeadline } from "@/lib/news/headline";
import { runPipeline, type SluggedCluster } from "@/lib/curation/pipeline";
import {
  explainImportance,
  type ImportanceBreakdown,
  type RankContext,
} from "@/lib/curation/rank";
import { loadSources } from "@/lib/curation/config";
import { refineTopics } from "@/lib/curation/refine";
import { flag } from "@/lib/flags";
import { excludedTermsIn, isExcluded } from "@/lib/curation/exclusions";
import { classifyRegion, isGccRegion, type Region } from "@/lib/curation/region";
import { getQuotes } from "@/lib/market/service";
import {
  isShouting,
  sentenceCaseHeadline,
  shortCompanyName,
  whyItMattersOf,
  subheadline,
  type Subheadline,
  type SubheadMove,
} from "@/lib/news/subheadline";
import { instrumentBySymbol } from "@/content/instruments";
import {
  classifySection,
  loadSections,
  sectionMeta,
  type SectionConfig,
} from "@/lib/curation/section";

/**
 * Read layer for the wire (§13). In production the cluster job persists ranked
 * clusters to Postgres and this reads them back (`dbReadWire`), merged with
 * Mizaan's own authored Eureka explainers. Invented demo news is reachable only
 * under DEMO_MODE=1 (see `loadAll`). Each cluster is tagged with a section
 * (deterministic, keyword-driven) and an optional image reference.
 */
/** A ranked cluster enriched with its editorial section + cover image. */
export interface WireCluster extends SluggedCluster {
  /**
   * The source's own headline (stored, untouched). `title` is what readers
   * see: the same text when it meets the headline rule, else its checked short
   * form or a trimmed form (lib/news/headline.ts). Logic that classifies a
   * story reads `sourceTitle ?? title`.
   */
  sourceTitle?: string;
  /** AI short headline and the source headline it was made from. */
  shortTitle?: string | null;
  shortTitleFor?: string | null;
  section: string;
  /** GCC country, "GCC", or "GLOBAL" (lib/curation/region.ts). */
  region: Region;
  dek: string | null;
  imageUrl: string | null;
  imageCredit: { credit: string; creditUrl: string } | null;
  /**
   * Mizaan 2.0 (§7.1–7.2, m2Ws4): which kind of image the resolver chose for
   * `imageUrl` (a chart, a photo, or the drawn section art when no photo is stored) and its alt
   * text. Absent with the flag off.
   */
  imageKind?: ImageKind;
  imageAlt?: string;
  /**
   * v3 L6: the importance score taken apart, from the same re-rank that set
   * `importanceScore` (so the card can never disagree with it). Absent for
   * stories not re-ranked at read time (authored, editorial, demo).
   */
  importance?: ImportanceBreakdown;
  /**
   * v3 L9: true when what readers see was written by AI — a stored AI brief or
   * the AI short headline. A source's own headline and summary are not.
   */
  aiAssisted?: boolean;
  /**
   * Front page enhancement 4.3 (m3Brand): the line under the headline — the
   * validated AI brief's first sentence, the source's summary, or a computed
   * line from stored data (lib/news/subheadline.ts). Absent with the flag off;
   * null when none qualifies (no filler).
   */
  subheadline?: Subheadline | null;
  /**
   * Front page enhancement 6.2 (m3Desks): the stored brief's own "Why it
   * matters" line, for Editor's Picks. Absent with the flag off.
   */
  whyItMatters?: string | null;
  /**
   * Upgrade audit 3.2.5: the stored title matched none of the story's reports,
   * so it is shown under its main report's headline and kept off the front page.
   */
  titleHeld?: boolean;
  /**
   * Upgrade brief A4: each report's source and time, for the front-page
   * traction signal (coverage growth over 6, 24 and 72 hours).
   */
  reports?: { source: string; at: string }[];
}

export interface ClusterMember {
  headline: string;
  sourceName: string;
  url: string;
  publishedAt: string;
  dek: string | null;
}

/** A cluster plus everything the detail view needs, computed once per request. */
interface LoadedCluster {
  cluster: WireCluster;
  members: ClusterMember[];
  primaryId: number;
  /** AI-written brief: fixtures carry demo bodies; live stories carry the Groq brief. */
  body: ArticleBody | null;
  /** Registered region of the primary report's source (content/sources.yaml). */
  sourceRegion: string | null;
  /** Extra illustrative photos for the story page (Pexels references). */
  gallery?: GalleryPhoto[];
}

/** An illustrative photo reference shown on the story page (URL + credit). */
export interface GalleryPhoto {
  url: string;
  alt: string;
  credit: string;
  creditUrl: string;
}

function context(clock: Date, articles: RawArticle[]): RankContext {
  const tiers: Record<string, string> = {};
  for (const a of articles) tiers[a.sourceId] = a.tier;
  // Demo price moves feed the demo ranking only; in production this is empty
  // (authored explainers are not ranked on invented market moves).
  const tickerMovePct: Record<string, number> = {};
  for (const row of demo.universe()) {
    tickerMovePct[row.symbol] = Math.abs(row.changePct);
  }
  return { tiers, tickerMovePct, now: clock };
}

function toMember(a: RawArticle): ClusterMember {
  return {
    headline: a.headline,
    sourceName: a.sourceName,
    url: a.url,
    publishedAt: a.publishedAt,
    dek: a.dek,
  };
}

/** Enrich a fixture-computed cluster with section + cover + members. The
 * `byId` map carries the fixture articles (demo-shifted in zero-key mode) so
 * members report the same dates the cluster was ranked on. */
function fixtureLoaded(
  cluster: SluggedCluster,
  byId: Map<number, RawArticle>,
): LoadedCluster {
  const primary = byId.get(cluster.primaryId);
  const section = classifySection({
    title: cluster.title,
    dek: primary?.dek ?? null,
    topics: cluster.topics,
    tickers: cluster.tickers,
    sourceId: primary?.sourceId ?? null,
  });
  // Prefer a resolved cover (demo only); fall back to any image reference on
  // the article, else null → the UI draws the generated section cover.
  const cover = demo.cover(cluster.primaryId);
  const wire: WireCluster = {
    ...cluster,
    section,
    region: classifyRegion({
      title: cluster.title,
      dek: primary?.dek ?? null,
      sourceRegion: sourceRegion(primary?.sourceId),
    }),
    dek: primary?.dek ?? null,
    imageUrl: cover?.url ?? primary?.imageUrl ?? null,
    imageCredit: cover ? { credit: cover.credit, creditUrl: cover.creditUrl } : null,
  };
  const members = cluster.articleIds
    .map((id) => byId.get(id))
    .filter((a): a is RawArticle => Boolean(a))
    .sort(
      (a, b) => new Date(a.publishedAt).getTime() - new Date(b.publishedAt).getTime(),
    )
    .map(toMember);
  return {
    cluster: wire,
    members,
    primaryId: cluster.primaryId,
    // Eureka explainers carry their authored body in every mode; demo news
    // bodies exist only under DEMO_MODE.
    body: eurekaBody(cluster.primaryId) ?? demo.articleBody(cluster.primaryId),
    sourceRegion: sourceRegion(primary?.sourceId),
  };
}

let sourceRegions: Map<string, string> | null = null;
/** The registered region of a source (content/sources.yaml), if any. */
function sourceRegion(sourceId: string | null | undefined): string | null {
  if (!sourceId) return null;
  if (!sourceRegions) {
    sourceRegions = new Map();
    for (const s of loadSources()) if (s.region) sourceRegions.set(s.id, s.region);
  }
  return sourceRegions.get(sourceId) ?? null;
}

/** Build a cluster from a persisted (live) row. Live articles carry no stored
 * image, so the UI draws the deterministic SVG cover. */
let tierById: Map<string, string> | null = null;
/** The tier of a source from content/sources.yaml (memoised). */
function sourceTier(id: string | null): string | null {
  if (!id) return null;
  if (!tierById) tierById = new Map(loadSources().map((s) => [s.id, s.tier]));
  return tierById.get(id) ?? null;
}

/**
 * Upgrade audit 3.2.5 (2027-01-02): a story kept the headline "Minutes of the
 * Federal Open Market Committee" after the Fed release moved to its own
 * story, leaving a gold report under the Fed's title. PURE: the stored title
 * must be the headline of one of the story's own reports. When it is not, the
 * story is shown under its main report's headline and held off the front page
 * (`titleHeld`), so title, article and sources describe the same event.
 */
const normTitle = (s: string): string =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
export function titleMatchesMembers(
  title: string,
  members: readonly { headline: string }[],
): boolean {
  if (members.length === 0) return true;
  const t = normTitle(title);
  return members.some((m) => normTitle(m.headline) === t);
}

function dbLoaded(stored: DbWireRow): LoadedCluster {
  const titleHeld = !titleMatchesMembers(stored.title, stored.members);
  const mainReport =
    stored.members.find((m) => m.dek !== null && m.dek === stored.primaryDek) ??
    stored.members[0];
  // The swap to the main report's headline ships with the front-page switch
  // (`frontPageGate`); the hold itself is only read by the gate.
  const row: DbWireRow =
    titleHeld && mainReport && flag("frontPageGate")
      ? { ...stored, title: mainReport.headline, shortTitle: null, shortTitleFor: null }
      : stored;
  // Tickers are RE-DERIVED at read time from the member headlines and deks with
  // the current matcher, rather than trusted from storage: rows written before
  // the matcher was tightened carry false tickers ("now" → NOW, "low" → LOW).
  // Mizaan 2.0 (#6): tickers from the main report only, and an ambiguous
  // company name needs the ticker or a corporate context beside it.
  const tickers = flag("m2Ws1")
    ? confirmedTickers(
        `${row.title} ${row.primaryDek ?? ""}`,
        classify(row.title, row.primaryDek).tickers,
      )
    : [...new Set(row.members.flatMap((m) => classify(m.headline, m.dek).tickers))];
  // Text stored before the sanitiser existed is cleaned on the way out too.
  const cluster: WireCluster = {
    slug: row.slug,
    title: cleanText(row.title),
    tickers,
    // v3 L4 (contentV3): topics from the main report only, with the
    // enforcement and energy rules (lib/curation/refine.ts).
    // Mizaan 2.0 (#5) uses the same main-report topics with the enforcement
    // rule, so an SEC enforcement action is no longer "Earnings".
    topics:
      flag("contentV3") || flag("m2Ws1")
        ? refineTopics({
            headline: row.title,
            dek: row.primaryDek,
            sourceTier: sourceTier(row.primarySourceId),
          })
        : row.topics,
    entities: row.entities,
    sourceIds: row.sourceIds,
    sourceCount: row.sourceCount,
    eventTime: row.eventTime,
    importanceScore: row.importanceScore,
    articleIds: row.articleIds,
    primaryId: row.primaryId,
    section: classifySection({
      title: row.title,
      dek: row.primaryDek,
      topics: row.topics,
      tickers,
      sourceId: row.primarySourceId,
    }),
    region: classifyRegion({
      title: row.title,
      dek: row.primaryDek,
      sourceRegion: sourceRegion(row.primarySourceId),
    }),
    dek: row.primaryDek === null ? null : cleanText(row.primaryDek),
    shortTitle: row.shortTitle ?? null,
    shortTitleFor:
      row.shortTitleFor === null || row.shortTitleFor === undefined
        ? null
        : cleanText(row.shortTitleFor),
    imageUrl: row.imageUrl,
    imageCredit: row.imageCredit,
    ...(titleHeld ? { titleHeld: true } : {}),
    reports: row.members.map((m) => ({ source: m.sourceName, at: m.publishedAt })),
  };
  return {
    cluster,
    members: row.members.map((m) => ({
      ...m,
      headline: cleanText(m.headline),
      dek: m.dek === null ? null : cleanText(m.dek),
    })),
    primaryId: row.primaryId,
    // An AI article that names an excluded term (content/exclusions.yaml — e.g.
    // a Qatar bank story whose background mentions the central bank) is not
    // shown; the story keeps its summary and the cluster job rewrites it.
    body:
      row.brief && excludedTermsIn(row.brief.md).length === 0
        ? { md: row.brief.md, model: row.brief.model }
        : null,
    sourceRegion: sourceRegion(row.primarySourceId),
    gallery: row.gallery ?? [],
  };
}

/**
 * Editorial exclusions (content/exclusions.yaml, owner decision 2026-11-19): no
 * Qatar Central Bank news and no Qatar politics. Ingest already drops these;
 * this hides any story stored before the rule existed, from every list, feed,
 * sitemap and story page. Checks the headline, dek and every clustered report.
 * (An AI article that names an excluded term is dropped in dbLoaded instead,
 * so a permitted story is not lost because of its generated background.)
 */
function isAllowedStory(l: LoadedCluster): boolean {
  const c = l.cluster;
  // English only (owner decision, 2026-12-02): a story stored before the rule
  // existed in another language is hidden everywhere, never edited.
  if (nonEnglishLanguage(`${c.title} ${c.dek ?? ""}`)) return false;
  // Mizaan 2.0 (#7): translated release headlines ("ADGM presenta el …").
  if (flag("m2Ws1") && headlineLanguage(c.sourceTitle ?? c.title)) return false;
  return !isExcluded({
    texts: [c.title, c.dek, ...l.members.flatMap((m) => [m.headline, m.dek])],
    sourceRegion: l.sourceRegion,
  });
}

/**
 * Collapse near-duplicate clusters on the live wire (Phase 2 §2): keep the first
 * of any same-section group whose titles are near-identical (token Jaccard ≥
 * threshold), dropping the rest so a paraphrase never appears as a second card.
 * Input is assumed importance-ranked, so the kept one is the stronger cluster.
 */
function collapseNearDuplicates(list: LoadedCluster[]): LoadedCluster[] {
  const kept: LoadedCluster[] = [];
  for (const l of list) {
    const dup = kept.some(
      (k) =>
        k.cluster.section === l.cluster.section &&
        titleSimilarity(k.cluster.title, l.cluster.title) >= DEFAULT_JACCARD_THRESHOLD,
    );
    if (!dup) kept.push(l);
  }
  return kept;
}

/** Rank a set of authored/demo articles into loaded clusters. */
async function rankAuthored(
  articles: RawArticle[],
  clock: Date,
): Promise<LoadedCluster[]> {
  if (articles.length === 0) return [];
  const byId = new Map<number, RawArticle>(articles.map((a) => [a.id, a]));
  const ranked = await runPipeline(
    articles.map((a) => ({
      id: a.id,
      sourceId: a.sourceId,
      trustScore: a.trustScore,
      headline: a.headline,
      dek: a.dek,
      publishedAt: a.publishedAt,
    })),
    context(clock, articles),
    new HashEmbedder(),
  );
  return ranked.map((c) => fixtureLoaded(c, byId));
}

/**
 * DEMO MODE ONLY: the full fixture wire, with every date shifted forward onto
 * the current demo window (lib/demo/clock.ts) and ranked against that clock, so
 * the demo always looks current. Returns [] outside demo mode.
 */
async function computeDemoWire(): Promise<LoadedCluster[]> {
  const fixtures = demo.articles();
  if (fixtures.length === 0) return [];
  const now = Date.now();
  return rankAuthored(
    fixtures.map((a) => ({ ...a, publishedAt: shiftFixtureDate(a.publishedAt, now) })),
    demoNow(now),
  );
}

/**
 * The evergreen Eureka explainers — authored, cited content served in every
 * mode. Ranked against the REAL clock with their authored dates, so they never
 * out-rank or masquerade as today's news.
 */
async function computeEurekaClusters(): Promise<LoadedCluster[]> {
  const loaded = (await rankAuthored(eurekaArticles(), new Date())).filter(
    (l) => l.cluster.section === "eureka",
  );
  // The photo the cluster job stored for each explainer (database read only;
  // none yet keeps the filler / drawn cover).
  let stored = new Map<string, { url: string; credit: string; creditUrl: string }[]>();
  if (isDbConfigured()) {
    try {
      const { dbPhotoSets } = await import("@/lib/db/queries/photos");
      stored = await dbPhotoSets(loaded.map((l) => eurekaCoverKey(l.primaryId)));
    } catch (err) {
      console.error("[eureka] cover read failed:", err);
    }
  }
  return loaded.map((l) => {
    const photo = stored.get(eurekaCoverKey(l.primaryId))?.[0];
    if (l.cluster.imageUrl || !photo) return l;
    return {
      ...l,
      cluster: {
        ...l.cluster,
        imageUrl: photo.url,
        imageCredit: { credit: photo.credit, creditUrl: photo.creditUrl },
      },
    };
  });
}

/**
 * A cluster is shown only when a reader actually gets an article: either an
 * AI-written article (a sectioned brief), OR a genuine dek — a real sentence, not a
 * government feed's description that just repeats the headline. Content-free
 * stubs (bare headline, no brief) are hidden until their brief is generated, so
 * the wire never shows a two-line "article". Applied to LIVE data only; the
 * authored fixtures all carry real deks, so the zero-key demo is unaffected.
 */
/**
 * Deal sections list deals as headline + link rows (owner decision for PR
 * Newswire, 2026-11-28: headline and link only), so a story there needs no AI
 * article or description to be shown.
 */
const HEADLINE_ROW_SECTIONS = new Set(["privateequity", "ibanking", "venture"]);

export function isSubstantive(l: Pick<LoadedCluster, "body" | "cluster">): boolean {
  if (l.body && l.body.md.trim().length > 0) return true;
  if (HEADLINE_ROW_SECTIONS.has(l.cluster.section)) return true;
  const dek = l.cluster.dek?.trim() ?? "";
  const title = l.cluster.title.trim();
  if (!dek || dek.toLowerCase() === title.toLowerCase()) return false;
  const words = dek.split(/\s+/).filter(Boolean).length;
  return words >= 6 && dek.length >= 40;
}

/**
 * Owner-curated editorial stories (content/editorial.ts): real, cited items an
 * editor promotes into the wire. Ranked against the real clock like live news,
 * and dropped automatically once they pass their expiry (72 hours by default),
 * so a hand-picked story can never sit at the top for days.
 */
async function computeEditorialClusters(): Promise<LoadedCluster[]> {
  const current = EDITORIAL_ARTICLES.filter((a) => isEditorialCurrent(a));
  return rankAuthored(current, new Date());
}

/**
 * Recompute every live story's importance with the CURRENT clock (Phase 2).
 *
 * The score the cluster job stores is frozen the moment a story leaves the
 * 48-hour clustering window, so sorting on it kept weeks-old stories at the top
 * of the wire. Every input to the score is available at read time — source
 * count, source tiers, the instruments' current moves and the event time — so
 * the score is simply computed again here, and the recency decay is always
 * measured from now.
 */
async function rankContextFor(clusters: WireCluster[]): Promise<RankContext> {
  const tiers: Record<string, string> = {};
  for (const s of loadSources()) tiers[s.id] = s.tier;
  const symbols = [...new Set(clusters.flatMap((c) => c.tickers))];
  const tickerMovePct: Record<string, number> = {};
  if (symbols.length > 0) {
    for (const [symbol, p] of await getQuotes(symbols)) {
      if (p.value) tickerMovePct[symbol] = Math.abs(p.value.changePct);
    }
  }
  return { tiers, tickerMovePct, now: new Date() };
}

/**
 * "Why this story is ranked here" (2026-11-27): the score's breakdown from the
 * same inputs the wire is ranked with. Null when it does not reproduce the
 * score shown (authored or editorial stories are scored differently), so the
 * panel never explains a number it did not compute.
 */
export async function explainRanking(
  cluster: WireCluster,
): Promise<ImportanceBreakdown | null> {
  if (cluster.sourceIds.length === 0) return null;
  try {
    const b = explainImportance(cluster, await rankContextFor([cluster]));
    return Math.abs(b.total - cluster.importanceScore) <= 1 ? b : null;
  } catch {
    return null;
  }
}

async function rerankNow(list: LoadedCluster[]): Promise<LoadedCluster[]> {
  if (list.length === 0) return list;
  const ctx = await rankContextFor(list.map((l) => l.cluster));
  for (const l of list) {
    const b = explainImportance(l.cluster, ctx);
    l.cluster.importanceScore = b.total;
    l.cluster.importance = b;
  }
  return list;
}

/**
 * The last wire this server instance read successfully. When the database
 * cannot be reached even after dbRead's retry (lib/db/client.ts), the pages
 * serve this — re-ranked against the current clock — instead of an empty
 * "No new stories" homepage. It is only used while it is younger than
 * LAST_GOOD_MAX_AGE_MS; past that, an honest empty state is better than old
 * news presented as current.
 */
export const LAST_GOOD_MAX_AGE_MS = 6 * 3_600_000;
let lastGood: { at: number; rows: DbWireRow[] } | null = null;

/**
 * A SHARED copy of the last good wire in KV (2026-11-27), for a freshly started
 * instance that holds none in memory: a slow first database read on a cold
 * instance otherwise rendered a section front with no stories. The copy is
 * slimmed to what lists need — no AI article bodies, galleries or per-source
 * deks — so it stays well under the KV value limit; during such an outage a
 * story page shows its headline, dek and sources without the AI article.
 */
export const WIRE_BACKUP_KEY = "wire:last-good:v1";
const WIRE_BACKUP_EVERY_MS = 10 * 60_000;
const WIRE_BACKUP_MAX_BYTES = 900_000;
let lastBackupAt = 0;

/** PURE: the wire as kept in the shared backup (lists only, no bodies). */
export function slimWireRows(rows: DbWireRow[]): DbWireRow[] {
  return rows.map((r) => ({
    ...r,
    brief: null,
    gallery: [],
    members: r.members.map((m) => ({ ...m, dek: null })),
  }));
}

function backupWire(rows: DbWireRow[]): void {
  if (Date.now() - lastBackupAt < WIRE_BACKUP_EVERY_MS) return;
  lastBackupAt = Date.now();
  const slim = slimWireRows(rows);
  if (JSON.stringify(slim).length > WIRE_BACKUP_MAX_BYTES) return;
  void cachePut(WIRE_BACKUP_KEY, LAST_GOOD_MAX_AGE_MS / 1000, {
    at: Date.now(),
    rows: slim,
  }).catch(() => {});
}

/** Test seam. */
export function __resetLastGoodWire(): void {
  lastGood = null;
  lastBackupAt = 0;
}

async function readWireRows(): Promise<DbWireRow[] | null> {
  try {
    const rows = await dbReadWire();
    if (rows.length > 0) {
      lastGood = { at: Date.now(), rows };
      backupWire(rows);
    }
    return rows;
  } catch (err) {
    if (lastGood && Date.now() - lastGood.at <= LAST_GOOD_MAX_AGE_MS) {
      console.error(
        `[wire] DB read failed; serving the last good wire from ${new Date(lastGood.at).toISOString()}:`,
        err,
      );
      return lastGood.rows;
    }
    const shared = await cacheGet<{ at: number; rows: DbWireRow[] }>(WIRE_BACKUP_KEY);
    if (shared && Date.now() - shared.at <= LAST_GOOD_MAX_AGE_MS) {
      console.error(
        `[wire] DB read failed; serving the shared backup wire from ${new Date(shared.at).toISOString()}:`,
        err,
      );
      return shared.rows;
    }
    console.error("[wire] DB read failed and no recent wire is held:", err);
    return null;
  }
}

/**
 * What readers see (owner rule, 2026-12-01): the headline within the rule —
 * the checked AI short form or a trimmed one — and no summary line that only
 * repeats the headline. Applied after every filter, which read the source
 * headline; the source headline stays on the story as `sourceTitle`.
 */
function presented(l: LoadedCluster): LoadedCluster {
  const c = l.cluster;
  const source = c.sourceTitle ?? c.title;
  const title = displayHeadline(
    source,
    { text: c.shortTitle ?? null, madeFor: c.shortTitleFor ?? null },
    c.dek,
  );
  const dek =
    dekRepeatsHeadline(source, c.dek) || dekRepeatsHeadline(title, c.dek)
      ? null
      : c.dek;
  // AI-written: a stored brief on a live story, or the AI short headline shown.
  const aiAssisted =
    c.aiAssisted === true || (c.shortTitle != null && title === c.shortTitle);
  return { ...l, cluster: { ...c, sourceTitle: source, title, dek, aiAssisted } };
}

/**
 * Front page enhancement 4.3 (m3Brand): sub-headlines and the all-caps fix,
 * computed once per wire. The stored move of a share the headline names is
 * read only for stories with neither a usable brief sentence nor a summary.
 * Never a vendor call (getQuotes reads stored quotes).
 */
async function withSubheadlines(list: LoadedCluster[]): Promise<LoadedCluster[]> {
  const pending: { l: LoadedCluster; symbol: string }[] = [];
  for (const l of list) {
    const c = l.cluster;
    const context = [
      c.dek ?? "",
      l.body?.md ?? "",
      ...l.members.map((m) => m.dek ?? ""),
    ].filter(Boolean);
    if (isShouting(c.title))
      c.title = sentenceCaseHeadline(c.title, context, c.tickers);
    const sourceTexts = l.members.flatMap((m) => [m.headline, m.dek ?? ""]);
    c.subheadline = subheadline({
      title: c.title,
      sourceTitle: c.sourceTitle ?? null,
      briefMd: l.body?.md ?? null,
      sourceTexts,
      eventTime: c.eventTime,
      dek: c.dek,
    });
    if (flag("m3Desks"))
      c.whyItMatters = whyItMattersOf({
        briefMd: l.body?.md ?? null,
        sourceTexts,
        eventTime: c.eventTime,
      });
    if (!c.subheadline) {
      const named = confirmedTickers(c.sourceTitle ?? c.title, c.tickers);
      if (named[0]) pending.push({ l, symbol: named[0] });
    }
  }
  if (pending.length === 0) return list;
  try {
    const quotes = await getQuotes([...new Set(pending.map((p) => p.symbol))]);
    for (const { l, symbol } of pending) {
      const p = quotes.get(symbol.toUpperCase());
      const inst = instrumentBySymbol(symbol);
      if (!p?.value || !p.asOf || !inst || inst.assetClass !== "equity") continue;
      const move: SubheadMove = {
        name: shortCompanyName(inst.name),
        symbol: inst.symbol,
        changePct: p.value.changePct,
        price: p.value.nativePrice ?? p.value.priceUsd,
        currency: p.value.nativePrice != null ? p.value.nativeCurrency : "USD",
        asOf: p.asOf,
      };
      const c = l.cluster;
      c.subheadline = subheadline({ title: c.title, sourceTitle: c.sourceTitle, move });
    }
  } catch (err) {
    console.error("[wire] sub-headline quotes unavailable:", err);
  }
  return list;
}

/** withSubheadlines only when m3Brand or m3Desks is on (unchanged with both off). */
async function withM3(list: LoadedCluster[]): Promise<LoadedCluster[]> {
  let out = list;
  // Front page enhancement 6.5 (m3Desks): no generic or repeated photo.
  if (flag("m3Desks")) {
    const clean = dropGenericPhotos(out.map((l) => l.cluster));
    out = out.map((l, i) => ({ ...l, cluster: clean[i]! }));
  }
  return flag("m3Brand") || flag("m3Desks") ? withSubheadlines(out) : out;
}

/**
 * Load the whole ranked wire once per request (React `cache` dedupes the calls
 * from readWire / readCluster / readSectionSummaries in a single render).
 *
 * PRODUCTION: the wire is the ranked clusters the ingest/cluster jobs persisted
 * to Postgres, plus the authored Eureka explainers and any current editorial
 * pick. If the database is empty or unreachable the wire is just the authored
 * content — it NEVER falls back to invented demo news.
 *
 * DEMO MODE (DEMO_MODE=1, no database rows): the committed fixture wire,
 * date-shifted so the demo looks current.
 */
const loadAll = cache(async (): Promise<LoadedCluster[]> => {
  const byImportance = (a: LoadedCluster, b: LoadedCluster) =>
    b.cluster.importanceScore - a.cluster.importanceScore;

  let live: LoadedCluster[] = [];
  if (isDbConfigured()) {
    const rows = await readWireRows();
    if (rows) {
      // Re-rank against the CURRENT clock, then collapse near-duplicate clusters
      // (same section, title Jaccard ≥ threshold) so a paraphrase never shows
      // twice — the stronger of the pair is the one kept. If the live quotes
      // used for ranking cannot be read, the stored scores stand: a ranking
      // input must never empty the wire.
      // A live story's body is its stored AI brief (authored and demo bodies are not).
      let loaded = rows.map(dbLoaded).map((l) => {
        l.cluster.aiAssisted = l.body !== null;
        return l;
      });
      try {
        loaded = await rerankNow(loaded);
      } catch (err) {
        console.error("[wire] re-rank failed; using stored scores:", err);
      }
      live = collapseNearDuplicates(loaded.sort(byImportance));
      // Mizaan 2.0 (5.5): one card per event, with every report's sources.
      if (flag("m2Ws2")) live = mergeSameEvents(live);
    }
  }

  if (live.length === 0 && isDemoMode())
    return withM3(
      await withResolvedImages(
        (await computeDemoWire()).filter(isAllowedStory).map(presented),
      ),
    );

  const liveSlugs = new Set(live.map((l) => l.cluster.slug));
  const [eureka, editorial] = await Promise.all([
    computeEurekaClusters(),
    computeEditorialClusters(),
  ]);
  // Real news leads; the evergreen explainers + curated editorial fall to their
  // natural rank by importance. Stub stories (no brief, no real dek) are hidden
  // so readers never get a two-line "article".
  return withM3(
    await withTopicPhotos(
      await withResolvedImages(
        await withFillers(
          [
            ...live,
            ...editorial.filter((l) => !liveSlugs.has(l.cluster.slug)),
            ...eureka.filter((l) => !liveSlugs.has(l.cluster.slug)),
          ]
            .filter(isSubstantive)
            .filter(isAllowedStory)
            .sort(byImportance)
            .map(presented),
        ),
      ),
    ),
  );
});

/**
 * Symbols with enough stored daily closes for a chart image: Postgres spans
 * (one query), or the sample candles in demo mode. Never a vendor call.
 */
async function chartedSymbols(symbols: string[]): Promise<Set<string>> {
  const out = new Set<string>();
  if (symbols.length === 0) return out;
  if (isDbConfigured()) {
    const { candleDateSpans } = await import("@/lib/db/queries/candles");
    const spans = await candleDateSpans(symbols);
    const now = Date.now();
    for (const [sym, sp] of spans) {
      const first = Date.parse(`${sp.first}T00:00:00Z`);
      const last = Date.parse(`${sp.last}T00:00:00Z`);
      // Current (within 10 days) and at least ~6 weeks deep (≥ 20 closes).
      if (now - last <= 10 * 86_400_000 && last - first >= 42 * 86_400_000)
        out.add(sym.toUpperCase());
    }
  } else if (isDemoMode()) {
    for (const sym of symbols)
      if (demo.candles(sym, "6M").length >= CHART_MIN_BARS) out.add(sym);
  }
  return out;
}

/**
 * Mizaan 2.0 image resolver (§7.1, m2Ws4): a chart, a matched photo or the
 * drawn section art for every story (lib/news/image-resolver.ts). Flag off,
 * or any failure: the stories pass through unchanged.
 */
async function withResolvedImages(list: LoadedCluster[]): Promise<LoadedCluster[]> {
  if (!flag("m2Ws4")) return list;
  try {
    const symbols = [
      ...new Set(
        list
          .map((l) => l.cluster.tickers[0]?.toUpperCase())
          .filter((s): s is string => Boolean(s)),
      ),
    ];
    const charted = await chartedSymbols(symbols);
    return list.map((l) => {
      const img = resolveImage(l.cluster, charted);
      return {
        ...l,
        cluster: {
          ...l.cluster,
          imageUrl: img.src,
          imageCredit: img.credit,
          imageKind: img.kind,
          imageAlt: img.alt,
        },
      };
    });
  } catch (err) {
    console.error("[wire] image resolver failed; stored covers kept:", err);
    return list;
  }
}

/**
 * Topic-matched stock photos (owner request, 2026-12-15;
 * lib/news/topic-photo.ts): a finance story outside the Gulf that the resolver
 * left on drawn art gets a photo of the subject its headline names (oil → a
 * refinery, the dollar → banknotes, Japan → Tokyo). Database read only, through
 * the same pool reader as the fillers. Any failure keeps the stories unchanged.
 */
async function withTopicPhotos(list: LoadedCluster[]): Promise<LoadedCluster[]> {
  try {
    const needed = new Set<string>();
    for (const l of list) {
      if (!wantsTopicPhoto(l.cluster)) continue;
      const topic = photoTopicFor(l.cluster.sourceTitle ?? l.cluster.title);
      if (topic) needed.add(topicPoolKey(topic.id));
    }
    if (needed.size === 0 || !isDbConfigured()) return list;
    const sets = await readFillerSets([...needed].map(fillerKey));
    const pools = new Map<string, FillerPhoto[]>(
      [...needed].map((pool) => [pool, sets.get(fillerKey(pool)) ?? []]),
    );
    const filled = assignTopicPhotos(
      list.map((l) => l.cluster),
      pools,
    );
    return list.map((l, i) => ({ ...l, cluster: filled[i]! }));
  } catch (err) {
    console.error("[wire] topic photos unavailable:", err);
    return list;
  }
}

/**
 * Every story without its own photo gets a filler from its section's pool
 * (lib/news/filler.ts; database read only). Any failure keeps the drawn covers.
 */
/**
 * Filler and topic photo pools, read cache-first (2026-12-16).
 *
 * 2026-11-28: owner screenshots showed whole pages of drawn covers when one
 * database read of the pools was slow; a failed read then fell back to the
 * last good copy. That copy held only the pools the instance had asked for
 * before, so a page could still lose its markets or economy photos, and every
 * render still waited on the database. On 2026-12-16 reads were taking about
 * 3 s against a 3 s timeout and cards showed drawn covers again.
 *
 * Now: the pools (refreshed weekly by the cluster job) are served from memory,
 * then from one KV copy holding EVERY pool; the database is read only when that
 * copy is older than FILLER_REFRESH_MS or lacks a requested pool, and a failed
 * read falls back to whatever copy exists, however old.
 */
export const FILLER_BACKUP_KEY = "fillers:pools:v2";
const LEGACY_FILLER_BACKUP_KEY = "fillers:pools:v1";
const FILLER_BACKUP_TTL_S = 14 * 24 * 3600;
const FILLER_REFRESH_MS = 30 * 60_000;
interface FillerSnapshot {
  at: number;
  sets: Map<string, FillerPhoto[]>;
}
let fillerSnapshot: FillerSnapshot | null = null;

/** Every section pool, so one database read refreshes all of them. */
function allSectionPoolKeys(): string[] {
  return [...Object.keys(FILLER_QUERIES), "gcc", "general"].map(fillerKey);
}

async function sharedFillerSnapshot(): Promise<FillerSnapshot | null> {
  try {
    const v2 = await cacheGet<{ at: number; sets: [string, FillerPhoto[]][] }>(
      FILLER_BACKUP_KEY,
    );
    if (v2 && Array.isArray(v2.sets) && v2.sets.length > 0)
      return { at: v2.at, sets: new Map(v2.sets) };
    const v1 = await cacheGet<[string, FillerPhoto[]][]>(LEGACY_FILLER_BACKUP_KEY);
    if (Array.isArray(v1) && v1.length > 0) return { at: 0, sets: new Map(v1) };
  } catch {
    // KV unavailable: fall through to the database.
  }
  return null;
}

function pick(
  sets: Map<string, FillerPhoto[]>,
  keys: string[],
): Map<string, FillerPhoto[]> {
  const out = new Map<string, FillerPhoto[]>();
  for (const k of keys) {
    const v = sets.get(k);
    if (v && v.length > 0) out.set(k, v);
  }
  return out;
}

export async function readFillerSets(
  keys: string[],
): Promise<Map<string, FillerPhoto[]>> {
  fillerSnapshot ??= await sharedFillerSnapshot();
  const snap = fillerSnapshot;
  if (
    snap &&
    Date.now() - snap.at < FILLER_REFRESH_MS &&
    keys.every((k) => snap.sets.has(k))
  )
    return pick(snap.sets, keys);
  try {
    const { dbPhotoSets } = await import("@/lib/db/queries/photos");
    const wanted = [...new Set([...keys, ...allSectionPoolKeys()])];
    const read = (await dbPhotoSets(wanted)) as Map<string, FillerPhoto[]>;
    const sets = new Map(snap?.sets ?? []);
    // A pool not in the database yet is remembered as empty, so it does not
    // send every render back to the database until the next refresh.
    for (const k of wanted) sets.set(k, read.get(k) ?? sets.get(k) ?? []);
    fillerSnapshot = { at: Date.now(), sets };
    void cachePut(FILLER_BACKUP_KEY, FILLER_BACKUP_TTL_S, {
      at: fillerSnapshot.at,
      sets: [...sets],
    }).catch(() => {});
    return pick(sets, keys);
  } catch (err) {
    if (snap) return pick(snap.sets, keys);
    throw err;
  }
}

/** Test seam. */
export function __resetFillerBackup(): void {
  fillerSnapshot = null;
}

async function withFillers(list: LoadedCluster[]): Promise<LoadedCluster[]> {
  try {
    const needed = new Set(
      list
        .filter((l) => !l.cluster.imageUrl)
        .map((l) => fillerPoolFor(l.cluster.section, l.cluster.region)),
    );
    if (needed.size === 0) return list;
    if (!isDbConfigured()) return list;
    const sets = await readFillerSets([...needed].map(fillerKey));
    const pools = new Map<string, FillerPhoto[]>(
      [...needed].map((pool) => [pool, sets.get(fillerKey(pool)) ?? []]),
    );
    const filled = assignFillers(
      list.map((l) => l.cluster),
      pools,
    );
    return list.map((l, i) => ({ ...l, cluster: filled[i]! }));
  } catch (err) {
    console.error("[wire] filler photos unavailable:", err);
    return list;
  }
}

async function allClusters(): Promise<WireCluster[]> {
  return (await loadAll()).map((l) => l.cluster);
}

export interface WireFilters {
  topic?: string;
  ticker?: string;
  section?: string;
  /** "gcc": stories about a Gulf country or the GCC as a whole. */
  region?: "gcc";
}

export async function readWire(filters: WireFilters = {}): Promise<WireCluster[]> {
  const clusters = await allClusters();
  return clusters.filter((c) => {
    if (filters.section && c.section !== filters.section) return false;
    if (filters.region === "gcc" && !isGccRegion(c.region)) return false;
    if (filters.topic && !c.topics.includes(filters.topic)) return false;
    if (filters.ticker && !c.tickers.includes(filters.ticker.toUpperCase()))
      return false;
    return true;
  });
}

export interface ClusterDetail {
  cluster: WireCluster;
  members: ClusterMember[];
  /** Original, AI-written body synthesised from the story's facts (never source text). */
  body: ArticleBody | null;
  /** Extra illustrative photos (empty when the story has none). */
  gallery: GalleryPhoto[];
}

export async function readCluster(slug: string): Promise<ClusterDetail | null> {
  let loaded = (await loadAll()).find((l) => l.cluster.slug === slug) ?? null;
  // A story older than the wire window is no longer in the lists, but its own
  // page must keep working (existing URLs never break).
  if (!loaded && isDbConfigured()) {
    try {
      const row = await dbReadWireBySlug(slug);
      if (row) loaded = (await rerankNow([dbLoaded(row)]))[0] ?? null;
    } catch (err) {
      console.error("[wire] story read failed:", err);
    }
  }
  // An excluded story has no page (content/exclusions.yaml): 404, not a redirect.
  if (!loaded || !isAllowedStory(loaded)) return null;
  // Fixtures carry authored demo bodies; live stories carry the Groq brief the
  // cluster job persisted. No brief → the UI falls back to the dek + source list.
  return {
    cluster: loaded.cluster,
    members: loaded.members,
    body: loaded.body,
    gallery: loaded.gallery ?? [],
  };
}

export function allTopics(): string[] {
  return [
    "monetary_policy",
    "inflation",
    "energy",
    "earnings",
    "regulation",
    "ipo",
    "private_equity",
    "mergers",
    "gcc",
    "crypto",
    "sports_business",
  ];
}

/** Section metadata for nav/chips, in file order. */
export function allSections(): SectionConfig[] {
  return loadSections();
}

export interface SectionSummary {
  section: SectionConfig;
  count: number;
  lead: WireCluster | null;
}

/** Per-section counts + lead story, and the financial / non-financial split. */
export async function readSectionSummaries(): Promise<{
  sections: SectionSummary[];
  total: number;
  nonFinancial: number;
  nonFinancialPct: number;
}> {
  const clusters = await allClusters();
  const sections = loadSections().map((section) => {
    const inSection = clusters.filter((c) => c.section === section.id);
    // The card leads with the highest-ranked story that has a photo, so the
    // section card shows a real image whenever one exists (owner request,
    // 2026-11-20); otherwise the top story and its drawn cover.
    const lead = inSection.find((c) => c.imageUrl) ?? inSection[0] ?? null;
    return { section, count: inSection.length, lead };
  });
  const total = clusters.length;
  const nonFinancial = clusters.filter((c) => !sectionMeta(c.section).financial).length;
  const nonFinancialPct = total === 0 ? 0 : Math.round((nonFinancial / total) * 100);
  return { sections, total, nonFinancial, nonFinancialPct };
}
