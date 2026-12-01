import { and, desc, eq, gte, inArray, ne } from "drizzle-orm";
import { dbRead, getDb } from "@/lib/db/client";
import { articles, clusterArticles, clusters, sources } from "@/lib/db/schema";

/**
 * Read the ranked, persisted wire back out of Postgres (§9 Stage 4). The
 * cluster job writes `clusters` + `cluster_articles`; this reconstructs the
 * same shape the fixture pipeline produces so `lib/news/read.ts` can serve
 * live clusters with an unchanged UI. No body text is read (§10) — only
 * headline metadata that ingest already stored.
 *
 * Returns [] when the DB is unconfigured or empty, so the caller falls back to
 * the fixture wire.
 */

export interface DbWireMember {
  headline: string;
  sourceName: string;
  url: string;
  publishedAt: string;
  dek: string | null;
}

export interface DbWireRow {
  slug: string;
  title: string;
  tickers: string[];
  topics: string[];
  entities: string[];
  sourceIds: string[];
  sourceCount: number;
  eventTime: string;
  importanceScore: number;
  articleIds: number[];
  primaryId: number;
  /** Source id (content/sources.yaml) of the primary article. */
  primarySourceId: string | null;
  primaryDek: string | null;
  /** AI-written brief persisted by the cluster job, if generated. */
  brief: { md: string; model: string } | null;
  /** AI short headline and the source headline it was made from (2026-12-01). */
  shortTitle?: string | null;
  shortTitleFor?: string | null;
  /** Pexels cover photo persisted by the cluster job, if resolved. */
  imageUrl: string | null;
  imageCredit: { credit: string; creditUrl: string } | null;
  /** Extra story-page photos (never the cover itself). */
  gallery: { url: string; alt: string; credit: string; creditUrl: string }[];
  members: DbWireMember[];
}

function uniq(values: (string | null | undefined)[]): string[] {
  return [...new Set(values.filter((v): v is string => Boolean(v)))];
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((v): v is string => typeof v === "string")
    : [];
}

/** How far back the wire reaches. Older stories keep their own page (see
 * `dbReadWireBySlug`) but no longer appear in lists. */
export const WIRE_WINDOW_DAYS = 14;
const WIRE_MAX_CLUSTERS = 400;

/**
 * The recent wire: every published cluster whose event falls inside the window,
 * newest first. Selection is by EVENT TIME, not by the stored importance score —
 * that score is frozen when a story leaves the clustering window, so ordering by
 * it kept weeks-old stories on top. The caller re-ranks with the current clock.
 */
export async function dbReadWire(
  windowDays: number = WIRE_WINDOW_DAYS,
): Promise<DbWireRow[]> {
  const since = new Date(Date.now() - windowDays * 86_400_000);
  return dbRead("dbReadWire", () => readClusters({ since }));
}

/** One story by slug, whatever its age — so old story URLs keep working. */
export async function dbReadWireBySlug(slug: string): Promise<DbWireRow | null> {
  return dbRead(
    "dbReadWireBySlug",
    async () => (await readClusters({ slug }))[0] ?? null,
  );
}

/**
 * For a story retired by a later clustering run: the slug of the published
 * story that now holds its main article, so the old URL keeps working.
 */
export async function dbSupersedingSlug(slug: string): Promise<string | null> {
  return dbRead("dbSupersedingSlug", async () => {
    const db = getDb();
    if (!db) return null;
    const [old] = await db
      .select({ id: clusters.id })
      .from(clusters)
      .where(and(eq(clusters.slug, slug), eq(clusters.status, "stale")))
      .limit(1);
    if (!old) return null;
    const [primary] = await db
      .select({ articleId: clusterArticles.articleId })
      .from(clusterArticles)
      .where(
        and(eq(clusterArticles.clusterId, old.id), eq(clusterArticles.isPrimary, true)),
      )
      .limit(1);
    if (!primary) return null;
    const [next] = await db
      .select({ slug: clusters.slug })
      .from(clusterArticles)
      .innerJoin(clusters, eq(clusters.id, clusterArticles.clusterId))
      .where(
        and(
          eq(clusterArticles.articleId, primary.articleId),
          eq(clusters.status, "published"),
          ne(clusters.id, old.id),
        ),
      )
      .orderBy(desc(clusters.lastUpdatedAt))
      .limit(1);
    return next?.slug ?? null;
  });
}

async function readClusters(filter: {
  since?: Date;
  slug?: string;
}): Promise<DbWireRow[]> {
  const db = getDb();
  if (!db) return [];

  const where = filter.slug
    ? and(eq(clusters.status, "published"), eq(clusters.slug, filter.slug))
    : and(
        eq(clusters.status, "published"),
        gte(clusters.eventTime, filter.since ?? new Date(0)),
      );

  const clusterRows = await db
    .select({
      id: clusters.id,
      slug: clusters.slug,
      title: clusters.title,
      primaryTopic: clusters.primaryTopic,
      tickers: clusters.tickers,
      eventTime: clusters.eventTime,
      importanceScore: clusters.importanceScore,
      sourceCount: clusters.sourceCount,
      briefMd: clusters.briefMd,
      briefModel: clusters.briefModel,
      shortTitle: clusters.shortTitle,
      shortTitleFor: clusters.shortTitleFor,
      coverUrl: clusters.coverUrl,
      coverCredit: clusters.coverCredit,
      coverCreditUrl: clusters.coverCreditUrl,
      coverGallery: clusters.coverGallery,
    })
    .from(clusters)
    .where(where)
    .orderBy(desc(clusters.eventTime))
    .limit(WIRE_MAX_CLUSTERS);

  if (clusterRows.length === 0) return [];

  const ids = clusterRows.map((c) => c.id);
  const memberRows = await db
    .select({
      clusterId: clusterArticles.clusterId,
      articleId: clusterArticles.articleId,
      isPrimary: clusterArticles.isPrimary,
      headline: articles.headline,
      dek: articles.dek,
      url: articles.url,
      publishedAt: articles.publishedAt,
      tickers: articles.tickers,
      topics: articles.topics,
      entities: articles.entities,
      sourceSlug: sources.slug,
      sourceName: sources.name,
    })
    .from(clusterArticles)
    .innerJoin(articles, eq(clusterArticles.articleId, articles.id))
    .innerJoin(sources, eq(articles.sourceId, sources.id))
    .where(inArray(clusterArticles.clusterId, ids));

  const byCluster = new Map<number, typeof memberRows>();
  for (const m of memberRows) {
    const list = byCluster.get(m.clusterId) ?? [];
    list.push(m);
    byCluster.set(m.clusterId, list);
  }

  const rows: DbWireRow[] = [];
  for (const c of clusterRows) {
    const members = (byCluster.get(c.id) ?? [])
      .slice()
      .sort((a, b) => a.publishedAt.getTime() - b.publishedAt.getTime());
    if (members.length === 0) continue;

    const primary = members.find((m) => m.isPrimary) ?? members[0];
    if (!primary) continue;
    const topics = uniq([c.primaryTopic, ...members.flatMap((m) => m.topics ?? [])]);
    const entities = uniq(members.flatMap((m) => asStringArray(m.entities)));
    const tickers =
      c.tickers && c.tickers.length > 0
        ? c.tickers
        : uniq(members.flatMap((m) => m.tickers ?? []));
    const sourceIds = uniq(members.map((m) => m.sourceSlug));

    rows.push({
      slug: c.slug,
      title: c.title,
      tickers,
      topics,
      entities,
      sourceIds,
      sourceCount: c.sourceCount || sourceIds.length,
      eventTime: (c.eventTime ?? primary.publishedAt).toISOString(),
      importanceScore: c.importanceScore,
      articleIds: members.map((m) => m.articleId),
      primaryId: primary.articleId,
      primarySourceId: primary.sourceSlug,
      primaryDek: primary.dek,
      brief: c.briefMd ? { md: c.briefMd, model: c.briefModel ?? "groq" } : null,
      shortTitle: c.shortTitle ?? null,
      shortTitleFor: c.shortTitleFor ?? null,
      imageUrl: c.coverUrl ?? null,
      imageCredit: c.coverUrl
        ? {
            credit: c.coverCredit ?? "Pexels",
            creditUrl: c.coverCreditUrl ?? "https://www.pexels.com",
          }
        : null,
      gallery: c.coverUrl
        ? (c.coverGallery ?? []).filter((g) => g.url !== c.coverUrl)
        : [],
      members: members.map((m) => ({
        headline: m.headline,
        sourceName: m.sourceName,
        url: m.url,
        publishedAt: m.publishedAt.toISOString(),
        dek: m.dek,
      })),
    });
  }
  return rows;
}
