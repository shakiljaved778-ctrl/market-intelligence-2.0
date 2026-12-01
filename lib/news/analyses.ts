import { isDbConfigured } from "@/lib/db/client";
import { checkExclusion } from "@/lib/curation/exclusions";
import {
  dbLatestAnalyses,
  dbPublishedAnalysis,
  type StoredAnalysis,
} from "@/lib/db/queries/analyses";

/**
 * Mizaan Edge analysis pieces for the site (global repositioning Phase 4).
 * Only PUBLISHED pieces are ever read here; a piece held for review is visible
 * only in the admin queue. The Qatar exclusions apply again at read time.
 */
const allowed = (a: StoredAnalysis) =>
  !checkExclusion({ texts: [a.title, ...a.takeaways, a.bodyMd] }).excluded;

export async function readAnalysis(slug: string): Promise<StoredAnalysis | null> {
  if (!isDbConfigured()) return null;
  try {
    const a = await dbPublishedAnalysis(slug);
    return a && allowed(a) ? a : null;
  } catch (err) {
    console.error("[analyses] read failed:", err);
    return null;
  }
}

export async function listAnalyses(limit = 12): Promise<StoredAnalysis[]> {
  if (!isDbConfigured()) return [];
  try {
    return (await dbLatestAnalyses("published", limit)).filter(allowed);
  } catch (err) {
    console.error("[analyses] list failed:", err);
    return [];
  }
}

/** Held drafts, newest first (admin only). */
export async function listReviewQueue(limit = 30): Promise<StoredAnalysis[]> {
  if (!isDbConfigured()) return [];
  try {
    return await dbLatestAnalyses("review", limit);
  } catch (err) {
    console.error("[analyses] queue read failed:", err);
    return [];
  }
}
