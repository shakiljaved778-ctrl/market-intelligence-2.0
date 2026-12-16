import { inArray, lt } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { articles, clusterArticles } from "@/lib/db/schema";

/**
 * Retention (§8): prune `articles` older than 90 days. Free Postgres storage is
 * the binding constraint, so this runs in the EOD job.
 *
 * Daily bars in `candles_daily` are KEPT — they are the quote pages' price
 * history (five years per tracked equity, a few MB in all). Intraday candles
 * are never written to Postgres: they live in KV and expire by TTL, so there is
 * nothing to prune for them. (Until 2026-11-19 this deleted every daily bar
 * older than 30 days, which wiped the stored history each night.)
 *
 * An article that belongs to a story is linked from `cluster_articles`, whose
 * foreign key blocks deleting the article. So the links of the expiring
 * articles go first. The story row itself is kept: its page still resolves
 * (title, short headline, AI summary), it just no longer lists the expired
 * reports. (Until 2026-12-15 the links were not removed, and the first night an
 * article in a story passed 90 days the EOD job failed on that foreign key.)
 */
export interface RetentionResult {
  articlesDeleted: number;
  intradayCandlesDeleted: number;
  skipped: boolean;
}

const ARTICLE_RETENTION_DAYS = 90;

export async function pruneRetention(now: Date = new Date()): Promise<RetentionResult> {
  const db = getDb();
  if (!db) return { articlesDeleted: 0, intradayCandlesDeleted: 0, skipped: true };

  const articleCutoff = new Date(now);
  articleCutoff.setDate(articleCutoff.getDate() - ARTICLE_RETENTION_DAYS);

  const expiring = db
    .select({ id: articles.id })
    .from(articles)
    .where(lt(articles.publishedAt, articleCutoff));
  await db.delete(clusterArticles).where(inArray(clusterArticles.articleId, expiring));

  const deletedArticles = await db
    .delete(articles)
    .where(lt(articles.publishedAt, articleCutoff))
    .returning({ id: articles.id });

  return {
    articlesDeleted: deletedArticles.length,
    intradayCandlesDeleted: 0,
    skipped: false,
  };
}
