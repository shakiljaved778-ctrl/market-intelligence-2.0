import { and, desc, eq, gte, inArray, isNull, ne, or, sql } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { articles, clusterArticles, clusters } from "@/lib/db/schema";

/**
 * Short headlines (owner rule, 2026-12-01; lib/news/headline.ts). Read and
 * write only the two additive columns; the source headline (`title`) is never
 * changed.
 */
export interface HeadlineCandidate {
  slug: string;
  title: string;
  dek: string | null;
}

/**
 * Published stories from the last `windowDays` whose source headline may be
 * over the limit (a cheap length pre-filter; the caller applies the exact
 * rule) and that have no short headline for their CURRENT title yet, most
 * important first.
 */
export async function clustersNeedingShortTitle(
  limit: number,
  windowDays = 7,
): Promise<HeadlineCandidate[]> {
  const db = getDb();
  if (!db || limit <= 0) return [];
  const since = new Date(Date.now() - windowDays * 86_400_000);
  const rows = await db
    .select({ id: clusters.id, slug: clusters.slug, title: clusters.title })
    .from(clusters)
    .where(
      and(
        eq(clusters.status, "published"),
        gte(clusters.eventTime, since),
        sql`length(${clusters.title}) > 55`,
        or(isNull(clusters.shortTitleFor), ne(clusters.shortTitleFor, clusters.title)),
      ),
    )
    .orderBy(desc(clusters.importanceScore))
    .limit(limit);
  if (rows.length === 0) return [];
  const primaries = await db
    .select({ clusterId: clusterArticles.clusterId, dek: articles.dek })
    .from(clusterArticles)
    .innerJoin(articles, eq(articles.id, clusterArticles.articleId))
    .where(
      and(
        inArray(
          clusterArticles.clusterId,
          rows.map((r) => r.id),
        ),
        eq(clusterArticles.isPrimary, true),
      ),
    );
  const dekOf = new Map(primaries.map((p) => [p.clusterId, p.dek]));
  return rows.map((r) => ({
    slug: r.slug,
    title: r.title,
    dek: dekOf.get(r.id) ?? null,
  }));
}

/**
 * Store a story's short headline, or null when none could be made — the
 * story then keeps its trimmed headline and is not retried for that title.
 */
export async function setClusterShortTitle(
  slug: string,
  shortTitle: string | null,
  madeFor: string,
): Promise<void> {
  const db = getDb();
  if (!db) return;
  await db
    .update(clusters)
    .set({ shortTitle, shortTitleFor: madeFor })
    .where(eq(clusters.slug, slug));
}
