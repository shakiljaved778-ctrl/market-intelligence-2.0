import { dbListCorrections } from "@/lib/db/queries/corrections";
import { flag } from "@/lib/flags";

/**
 * Corrections log (Phase 4 §4). A transparent, append-only record of material
 * corrections. In production this is backed by a `corrections` table; with zero
 * keys it reads this committed list (empty to date — an honest "none yet" state).
 * The /corrections page renders whatever this returns as a simple list.
 */
export interface Correction {
  /** ISO date the correction was issued. */
  date: string;
  /** The story corrected (headline). */
  headline: string;
  /** What was wrong and what changed. */
  note: string;
  /** Optional link to the corrected story. */
  url?: string;
}

/** Committed corrections (none to date). Live mode reads the DB table instead. */
const COMMITTED: Correction[] = [];

export async function listCorrections(): Promise<Correction[]> {
  // v3 Phase 7B (distV3): corrections issued from the admin queue are stored
  // in the `corrections` table; the committed list stays as the base.
  const issued: Correction[] = flag("distV3")
    ? (await dbListCorrections()).map((r) => ({
        date: r.issuedAt,
        headline: r.headline,
        note: r.note,
        url: r.storySlug ? `/news/${r.storySlug}` : undefined,
      }))
    : [];
  return [...issued, ...COMMITTED].sort((a, b) => b.date.localeCompare(a.date));
}
