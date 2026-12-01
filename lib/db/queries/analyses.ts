import { and, desc, eq, gte } from "drizzle-orm";
import { dbRead, getDb } from "@/lib/db/client";
import { analyses } from "@/lib/db/schema";

export type AnalysisStatus = "published" | "review" | "rejected";
export type AnalysisLens = "gulf" | "global";

export interface AnalysisSource {
  title: string;
  source: string;
  url: string;
  publishedAt: string;
}

export interface StoredAnalysis {
  slug: string;
  status: AnalysisStatus;
  lens: AnalysisLens;
  clusterSlug: string;
  title: string;
  takeaways: string[];
  bodyMd: string;
  sources: AnalysisSource[];
  marketKeys: string[];
  issues: string[];
  conflicts: string[];
  model: string;
  createdAt: string;
}

type Row = typeof analyses.$inferSelect;
const toStored = (r: Row): StoredAnalysis => ({
  slug: r.slug,
  status: r.status === "published" || r.status === "rejected" ? r.status : "review",
  lens: r.lens === "global" ? "global" : "gulf",
  clusterSlug: r.clusterSlug,
  title: r.title,
  takeaways: r.takeaways,
  bodyMd: r.bodyMd,
  sources: r.sources,
  marketKeys: r.marketKeys,
  issues: r.issues,
  conflicts: r.conflicts,
  model: r.model,
  createdAt: r.createdAt.toISOString(),
});

/** Insert a piece (job only). A slug written twice keeps the first. */
export async function persistAnalysis(
  a: Omit<StoredAnalysis, "createdAt">,
): Promise<void> {
  const db = getDb();
  if (!db) return;
  await db.insert(analyses).values(a).onConflictDoNothing({ target: analyses.slug });
}

/** Pieces created since `since` (any status) — for the job's schedule. */
export async function dbAnalysesSince(since: Date): Promise<StoredAnalysis[]> {
  const db = getDb();
  if (!db) return [];
  const rows = await db
    .select()
    .from(analyses)
    .where(gte(analyses.createdAt, since))
    .orderBy(desc(analyses.createdAt));
  return rows.map(toStored);
}

/** One PUBLISHED piece by slug (a held draft is never served). */
export async function dbPublishedAnalysis(
  slug: string,
): Promise<StoredAnalysis | null> {
  return dbRead("dbPublishedAnalysis", async () => {
    const db = getDb();
    if (!db) return null;
    const rows = await db
      .select()
      .from(analyses)
      .where(and(eq(analyses.slug, slug), eq(analyses.status, "published")))
      .limit(1);
    return rows[0] ? toStored(rows[0]) : null;
  });
}

/** Latest pieces with a status, newest first. */
export async function dbLatestAnalyses(
  status: AnalysisStatus,
  limit: number,
): Promise<StoredAnalysis[]> {
  return dbRead("dbLatestAnalyses", async () => {
    const db = getDb();
    if (!db) return [];
    const rows = await db
      .select()
      .from(analyses)
      .where(eq(analyses.status, status))
      .orderBy(desc(analyses.createdAt))
      .limit(limit);
    return rows.map(toStored);
  });
}

/** Editor decision from the admin queue: publish, hold or reject one piece. */
export async function setAnalysisStatus(
  slug: string,
  status: AnalysisStatus,
): Promise<void> {
  const db = getDb();
  if (!db) return;
  await db.update(analyses).set({ status }).where(eq(analyses.slug, slug));
}
