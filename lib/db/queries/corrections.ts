import { desc, eq } from "drizzle-orm";
import { dbRead, getDb } from "@/lib/db/client";
import { corrections } from "@/lib/db/schema";

/**
 * v3 Phase 7B (`distV3`): the corrections log. Insert-only: there is no update
 * or delete here, by design (a correction is a permanent public record).
 * Reads never throw: a missing table (migration not yet applied) or an
 * unreachable database reads as "no corrections".
 */
export interface CorrectionRow {
  id: number;
  issuedAt: string;
  headline: string;
  note: string;
  storySlug: string | null;
}

export async function insertCorrection(input: {
  headline: string;
  note: string;
  storySlug: string | null;
}): Promise<boolean> {
  const db = getDb();
  if (!db) return false;
  try {
    await db.insert(corrections).values(input);
    return true;
  } catch (err) {
    console.error("[corrections] insert failed:", err);
    return false;
  }
}

function toRow(r: typeof corrections.$inferSelect): CorrectionRow {
  return {
    id: r.id,
    issuedAt: r.issuedAt.toISOString(),
    headline: r.headline,
    note: r.note,
    storySlug: r.storySlug,
  };
}

export async function dbListCorrections(limit = 200): Promise<CorrectionRow[]> {
  const db = getDb();
  if (!db) return [];
  try {
    const rows = await dbRead("corrections:list", () =>
      db.select().from(corrections).orderBy(desc(corrections.issuedAt)).limit(limit),
    );
    return rows.map(toRow);
  } catch (err) {
    console.error("[corrections] list failed:", err);
    return [];
  }
}

export async function dbCorrectionsForStory(slug: string): Promise<CorrectionRow[]> {
  const db = getDb();
  if (!db) return [];
  try {
    const rows = await dbRead(`corrections:${slug}`, () =>
      db
        .select()
        .from(corrections)
        .where(eq(corrections.storySlug, slug))
        .orderBy(desc(corrections.issuedAt)),
    );
    return rows.map(toRow);
  } catch (err) {
    console.error("[corrections] story read failed:", err);
    return [];
  }
}
