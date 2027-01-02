import { excludedTermsIn } from "@/lib/curation/exclusions";
import { and, desc, eq, gte, inArray, isNull, notInArray, sql } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { articles, clusterArticles, clusters, sources } from "@/lib/db/schema";
import { classify } from "@/lib/curation/classify";
import type { SourceConfig } from "@/lib/curation/config";
import type { NormalizedArticle } from "@/lib/curation/normalize";
import type { PipelineArticle, SluggedCluster } from "@/lib/curation/pipeline";

/**
 * Persistence for the curation engine (§8, §9). Articles are stored with NO
 * body column (enforced by the schema). All functions no-op without a DB.
 */

export async function ensureSources(
  configs: SourceConfig[],
): Promise<Map<string, number>> {
  const db = getDb();
  const map = new Map<string, number>();
  if (!db) return map;
  for (const s of configs) {
    const [row] = await db
      .insert(sources)
      .values({
        slug: s.id,
        name: s.name,
        homepage: s.homepage ?? null,
        feedUrl: s.feed_url,
        kind: s.kind,
        region: s.region ?? null,
        tier: s.tier,
        trustScore: s.trust_score,
        licenseNote: s.license_note,
        active: s.active,
      })
      .onConflictDoUpdate({
        target: sources.slug,
        set: { name: s.name, trustScore: s.trust_score, active: s.active },
      })
      .returning({ id: sources.id });
    if (row) map.set(s.id, row.id);
  }
  return map;
}

/**
 * Upgrade audit A1 (2027-01-02): `sources.last_fetched_at` and
 * `failure_count` existed but were never written, so the registry could not
 * say when a feed last worked. Existing columns only; no-op without a DB.
 */
export async function recordFetchResults(
  fetched: readonly string[],
  failed: readonly string[],
  now: Date = new Date(),
): Promise<void> {
  const db = getDb();
  if (!db) return;
  if (fetched.length > 0)
    await db
      .update(sources)
      .set({ lastFetchedAt: now, failureCount: 0 })
      .where(inArray(sources.slug, [...fetched]));
  if (failed.length > 0)
    await db
      .update(sources)
      .set({ failureCount: sql`${sources.failureCount} + 1` })
      .where(inArray(sources.slug, [...failed]));
}

export async function persistArticles(
  items: NormalizedArticle[],
  sourceMap: Map<string, number>,
): Promise<number> {
  const db = getDb();
  if (!db || items.length === 0) return 0;
  let stored = 0;
  for (const a of items) {
    const sourceId = sourceMap.get(a.sourceId);
    if (sourceId === undefined) continue;
    const c = classify(a.headline, a.dek);
    const res = await db
      .insert(articles)
      .values({
        sourceId,
        url: a.url,
        canonicalUrl: a.canonicalUrl,
        headline: a.headline,
        dek: a.dek,
        publishedAt: new Date(a.publishedAt),
        author: a.author,
        rawHash: a.rawHash,
        tickers: c.tickers,
        topics: c.topics,
        entities: c.entities,
        status: "new",
        // NO body — the column does not exist (§10).
      })
      .onConflictDoNothing({ target: articles.url })
      .returning({ id: articles.id });
    stored += res.length;
  }
  return stored;
}

/**
 * Of these URLs, the ones already stored as articles (Wall Street sources,
 * 2026-12-01: an EDGAR filing already stored is not re-read). Read-only.
 */
export async function dbKnownArticleUrls(urls: string[]): Promise<Set<string>> {
  const db = getDb();
  if (!db || urls.length === 0) return new Set();
  const rows = await db
    .select({ url: articles.url })
    .from(articles)
    .where(inArray(articles.url, urls));
  return new Set(rows.map((r) => r.url));
}

/** Recent articles for the cluster stage, joined to their source tier/trust. */
export async function dbRecentArticles(
  sinceHours = 48,
  /** Only these sources (by slug), when given. */
  onlySources?: string[],
): Promise<
  (PipelineArticle & { trustScore: number; sourceSlug: string; url: string })[]
> {
  const db = getDb();
  if (!db) return [];
  const since = new Date(Date.now() - sinceHours * 3_600_000);
  const rows = await db
    .select({
      id: articles.id,
      headline: articles.headline,
      dek: articles.dek,
      publishedAt: articles.publishedAt,
      url: articles.url,
      sourceSlug: sources.slug,
      trustScore: sources.trustScore,
    })
    .from(articles)
    .innerJoin(sources, eq(articles.sourceId, sources.id))
    .where(
      onlySources && onlySources.length > 0
        ? and(gte(articles.publishedAt, since), inArray(sources.slug, onlySources))
        : gte(articles.publishedAt, since),
    );
  return rows.map((r) => ({
    id: r.id,
    sourceId: r.sourceSlug,
    sourceSlug: r.sourceSlug,
    trustScore: r.trustScore,
    headline: r.headline,
    dek: r.dek,
    publishedAt: r.publishedAt.toISOString(),
    url: r.url,
  }));
}

export async function persistClusters(ranked: SluggedCluster[]): Promise<number> {
  const db = getDb();
  if (!db || ranked.length === 0) return 0;
  let stored = 0;
  for (const c of ranked) {
    const [row] = await db
      .insert(clusters)
      .values({
        slug: c.slug,
        title: c.title,
        primaryTopic: c.topics[0] ?? null,
        tickers: c.tickers,
        eventTime: new Date(c.eventTime),
        importanceScore: c.importanceScore,
        sourceCount: c.sourceCount,
        articleCount: c.articleIds.length,
        lastUpdatedAt: new Date(),
        status: "published",
      })
      .onConflictDoUpdate({
        target: clusters.slug,
        // A re-run can change a story's membership (a split or merge), so its
        // time, instruments and topic follow the current members too.
        set: {
          primaryTopic: c.topics[0] ?? null,
          tickers: c.tickers,
          eventTime: new Date(c.eventTime),
          importanceScore: c.importanceScore,
          sourceCount: c.sourceCount,
          articleCount: c.articleIds.length,
          lastUpdatedAt: new Date(),
        },
      })
      .returning({ id: clusters.id });
    if (!row) continue;

    // Drop links to articles that are no longer members of this story.
    if (c.articleIds.length > 0) {
      await db
        .delete(clusterArticles)
        .where(
          and(
            eq(clusterArticles.clusterId, row.id),
            notInArray(clusterArticles.articleId, c.articleIds),
          ),
        );
    }

    // Mark member articles clustered and (re)link them.
    await db
      .update(articles)
      .set({ status: "clustered" })
      .where(inArray(articles.id, c.articleIds));
    for (const articleId of c.articleIds) {
      await db
        .insert(clusterArticles)
        .values({ clusterId: row.id, articleId, isPrimary: articleId === c.primaryId })
        .onConflictDoNothing();
    }
    stored += 1;
  }
  await supersedeReplacedClusters(ranked);
  return stored;
}

/** How far back a run re-clusters (jobs read the last 48h of articles). */
const RECLUSTER_WINDOW_MS = 48 * 3_600_000;

/**
 * Retire stories a later run has split or merged. A published cluster from the
 * re-clustered window whose slug this run did not produce, and whose articles
 * ALL belong to clusters this run did produce, has been replaced: it is marked
 * "stale" so the wire stops showing it (the wire reads published clusters
 * only). Nothing is deleted; its page redirects to the story that now holds its
 * main article (dbSupersedingSlug). A story only partly taken over keeps its
 * remaining articles (see below). Returns the number retired or trimmed.
 */
export async function supersedeReplacedClusters(
  ranked: SluggedCluster[],
): Promise<number> {
  const db = getDb();
  if (!db || ranked.length === 0) return 0;
  const current = new Set(ranked.flatMap((c) => c.articleIds));
  const since = new Date(Date.now() - RECLUSTER_WINDOW_MS);
  const candidates = await db
    .select({ id: clusters.id })
    .from(clusters)
    .where(
      and(
        eq(clusters.status, "published"),
        gte(clusters.eventTime, since),
        notInArray(
          clusters.slug,
          ranked.map((c) => c.slug),
        ),
      ),
    );
  if (candidates.length === 0) return 0;
  const links = await db
    .select({
      clusterId: clusterArticles.clusterId,
      articleId: clusterArticles.articleId,
    })
    .from(clusterArticles)
    .where(
      inArray(
        clusterArticles.clusterId,
        candidates.map((c) => c.id),
      ),
    );
  const members = new Map<number, number[]>();
  for (const l of links)
    members.set(l.clusterId, [...(members.get(l.clusterId) ?? []), l.articleId]);
  const replaced: number[] = [];
  const trimmed: number[] = [];
  for (const { id } of candidates) {
    const ids = members.get(id) ?? [];
    const moved = ids.filter((a) => current.has(a));
    if (moved.length === 0) continue;
    if (moved.length === ids.length) {
      replaced.push(id);
      continue;
    }
    // Partly split: some articles now belong to this run's stories, the rest
    // are older than the window. Keep the story for the articles that remain,
    // with its time and counts taken from them, and drop the article text,
    // which was written from facts that are no longer its own.
    const remaining = ids.filter((a) => !current.has(a));
    const rows = await db
      .select({ publishedAt: articles.publishedAt, sourceId: articles.sourceId })
      .from(articles)
      .where(inArray(articles.id, remaining));
    if (rows.length === 0) continue;
    await db
      .delete(clusterArticles)
      .where(
        and(
          eq(clusterArticles.clusterId, id),
          inArray(clusterArticles.articleId, moved),
        ),
      );
    await db
      .update(clusters)
      .set({
        eventTime: new Date(Math.max(...rows.map((r) => r.publishedAt.getTime()))),
        articleCount: rows.length,
        sourceCount: new Set(rows.map((r) => r.sourceId)).size,
        briefMd: null,
        briefModel: null,
        lastUpdatedAt: new Date(),
      })
      .where(eq(clusters.id, id));
    trimmed.push(id);
  }
  if (replaced.length > 0) {
    await db
      .update(clusters)
      .set({ status: "stale", lastUpdatedAt: new Date() })
      .where(inArray(clusters.id, replaced));
  }
  if (replaced.length || trimmed.length) {
    console.log(
      `[cluster] retired ${replaced.length} replaced stories, trimmed ${trimmed.length} split stories`,
    );
  }
  return replaced.length + trimmed.length;
}

/** A published story with no AI article yet, with what is needed to write one. */
export interface ClusterNeedingBrief {
  slug: string;
  title: string;
  tickers: string[];
  primaryTopic: string | null;
  eventTime: Date;
  primaryArticleId: number;
  primaryDek: string | null;
  /** Content ids (content/sources.yaml) of the member articles' sources. */
  sourceSlugs: string[];
  deks: string[];
}

/**
 * Published stories from the last `windowDays` with no AI article, newest
 * first. The cluster job writes their articles with whatever Groq calls are
 * left after the current run's stories — so a story that missed its run, or
 * lost its article when a later run split it, is not left as a bare headline.
 */
export async function clustersNeedingBrief(
  limit: number,
  windowDays = 14,
): Promise<ClusterNeedingBrief[]> {
  return clustersMissing("brief", limit, windowDays);
}

/**
 * Published stories from the last `windowDays` still on the drawn cover (no
 * photo), newest first — including stories older than the cluster job's 48h
 * re-cluster window, which section pages still list (owner request,
 * 2026-11-20: no blank cards).
 */
export async function clustersNeedingCover(
  limit: number,
  windowDays = 30,
): Promise<ClusterNeedingBrief[]> {
  return clustersMissing("cover", limit, windowDays);
}

async function clustersMissing(
  what: "brief" | "cover",
  limit: number,
  windowDays: number,
): Promise<ClusterNeedingBrief[]> {
  const db = getDb();
  if (!db || limit <= 0) return [];
  const since = new Date(Date.now() - windowDays * 86_400_000);
  const rows = await db
    .select({
      id: clusters.id,
      slug: clusters.slug,
      title: clusters.title,
      tickers: clusters.tickers,
      primaryTopic: clusters.primaryTopic,
      eventTime: clusters.eventTime,
    })
    .from(clusters)
    .where(
      and(
        eq(clusters.status, "published"),
        what === "brief" ? isNull(clusters.briefMd) : isNull(clusters.coverUrl),
        gte(clusters.eventTime, since),
      ),
    )
    .orderBy(desc(clusters.eventTime))
    .limit(limit);
  if (rows.length === 0) return [];
  const members = await db
    .select({
      clusterId: clusterArticles.clusterId,
      articleId: clusterArticles.articleId,
      isPrimary: clusterArticles.isPrimary,
      dek: articles.dek,
      sourceSlug: sources.slug,
    })
    .from(clusterArticles)
    .innerJoin(articles, eq(articles.id, clusterArticles.articleId))
    .innerJoin(sources, eq(sources.id, articles.sourceId))
    .where(
      inArray(
        clusterArticles.clusterId,
        rows.map((r) => r.id),
      ),
    );
  return rows.flatMap((r) => {
    const m = members.filter((x) => x.clusterId === r.id);
    const primary = m.find((x) => x.isPrimary) ?? m[0];
    if (!primary || !r.eventTime) return [];
    return [
      {
        slug: r.slug,
        title: r.title,
        tickers: r.tickers ?? [],
        primaryTopic: r.primaryTopic,
        eventTime: r.eventTime,
        primaryArticleId: primary.articleId,
        primaryDek: primary.dek,
        sourceSlugs: [...new Set(m.map((x) => x.sourceSlug))],
        deks: m.map((x) => x.dek).filter((d): d is string => Boolean(d && d.trim())),
      },
    ];
  });
}

/** What the cluster job needs to know about a stored brief. */
export interface StoredBriefInfo {
  words: number;
  model: string | null;
  /** The brief names an editorially excluded term (content/exclusions.yaml). */
  mentionsExcluded: boolean;
}

/**
 * The stored briefs for these clusters: word count and the model tag they were
 * written with (slug -> info). A cluster with no brief is absent from the map.
 */
export async function existingClusterBriefs(
  slugs: string[],
): Promise<Map<string, StoredBriefInfo>> {
  const have = new Map<string, StoredBriefInfo>();
  const db = getDb();
  if (!db || slugs.length === 0) return have;
  const rows = await db
    .select({
      slug: clusters.slug,
      briefMd: clusters.briefMd,
      briefModel: clusters.briefModel,
    })
    .from(clusters)
    .where(inArray(clusters.slug, slugs));
  for (const r of rows) {
    if (r.briefMd) {
      have.set(r.slug, {
        words: r.briefMd.split(/\s+/).filter(Boolean).length,
        model: r.briefModel,
        mentionsExcluded: excludedTermsIn(r.briefMd).length > 0,
      });
    }
  }
  return have;
}

/** Persist an AI-written brief onto a cluster (original content only, §10/§13). */
export async function setClusterBrief(
  slug: string,
  briefMd: string,
  briefModel: string,
): Promise<void> {
  const db = getDb();
  if (!db) return;
  await db.update(clusters).set({ briefMd, briefModel }).where(eq(clusters.slug, slug));
}

/** Slugs among `slugs` whose cluster already has a cover photo (skip re-fetch). */
export async function existingClusterCovers(slugs: string[]): Promise<Set<string>> {
  const have = new Set<string>();
  const db = getDb();
  if (!db || slugs.length === 0) return have;
  const rows = await db
    .select({ slug: clusters.slug, coverUrl: clusters.coverUrl })
    .from(clusters)
    .where(inArray(clusters.slug, slugs));
  for (const r of rows) if (r.coverUrl) have.add(r.slug);
  return have;
}

/**
 * Cover photos must not repeat across recent stories (owner feedback,
 * 2026-11-19: "these are duplicated images"). For published stories from the
 * last `windowDays`, a photo URL held by more than one story is kept on the
 * oldest holder and cleared from the rest, so the cluster job can give them a
 * different photo. Returns the URLs still in use (to exclude from new picks)
 * and how many covers were cleared.
 */
export async function dedupeRecentCovers(
  windowDays = 14,
): Promise<{ inUse: Set<string>; cleared: number }> {
  const inUse = new Set<string>();
  const db = getDb();
  if (!db) return { inUse, cleared: 0 };
  const since = new Date(Date.now() - windowDays * 86_400_000);
  const rows = await db
    .select({
      id: clusters.id,
      coverUrl: clusters.coverUrl,
      coverGallery: clusters.coverGallery,
    })
    .from(clusters)
    .where(and(eq(clusters.status, "published"), gte(clusters.eventTime, since)))
    .orderBy(clusters.id);
  const repeats: number[] = [];
  for (const r of rows) {
    if (!r.coverUrl) continue;
    if (inUse.has(r.coverUrl)) repeats.push(r.id);
    else inUse.add(r.coverUrl);
  }
  // Gallery photos count as in use too, so a new cover never repeats a photo
  // shown inside another story.
  for (const r of rows) for (const g of r.coverGallery ?? []) inUse.add(g.url);
  if (repeats.length > 0) {
    await db
      .update(clusters)
      .set({
        coverUrl: null,
        coverCredit: null,
        coverCreditUrl: null,
        coverGallery: null,
      })
      .where(inArray(clusters.id, repeats));
  }
  return { inUse, cleared: repeats.length };
}

/** A story-page photo reference (URL + alt + attribution; never body text). */
export interface GalleryPhoto {
  url: string;
  alt: string;
  credit: string;
  creditUrl: string;
}

/**
 * Persist a Pexels cover reference onto a cluster (URL + attribution, §13),
 * and — when given — the story page's extra photos.
 */
export async function setClusterCover(
  slug: string,
  coverUrl: string,
  coverCredit: string,
  coverCreditUrl: string,
  gallery?: GalleryPhoto[],
): Promise<void> {
  const db = getDb();
  if (!db) return;
  await db
    .update(clusters)
    .set({
      coverUrl,
      coverCredit,
      coverCreditUrl,
      ...(gallery ? { coverGallery: gallery } : {}),
    })
    .where(eq(clusters.slug, slug));
}

/** Persist only the extra story-page photos (for stories that already have a cover). */
export async function setClusterGallery(
  slug: string,
  gallery: GalleryPhoto[],
): Promise<void> {
  const db = getDb();
  if (!db) return;
  await db
    .update(clusters)
    .set({ coverGallery: gallery })
    .where(eq(clusters.slug, slug));
}

/** Of `slugs`, the stories that have a cover photo but no gallery yet, with their cover. */
export async function clustersNeedingGallery(
  slugs: string[],
): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const db = getDb();
  if (!db || slugs.length === 0) return out;
  const rows = await db
    .select({
      slug: clusters.slug,
      coverUrl: clusters.coverUrl,
      coverGallery: clusters.coverGallery,
    })
    .from(clusters)
    .where(inArray(clusters.slug, slugs));
  for (const r of rows) {
    if (r.coverUrl && (r.coverGallery == null || r.coverGallery.length === 0)) {
      out.set(r.slug, r.coverUrl);
    }
  }
  return out;
}
