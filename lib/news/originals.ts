import { isDbConfigured } from "@/lib/db/client";
import { checkExclusion } from "@/lib/curation/exclusions";
import {
  dbLatestOriginal,
  dbOriginalBySlug,
  type StoredOriginal,
} from "@/lib/db/queries/originals";

/** A Mizaan Original leads the homepage only while it is this fresh. */
export const ORIGINAL_MAX_AGE_H = 36;

const allowed = (o: StoredOriginal) =>
  !checkExclusion({ texts: [o.title, o.dek, o.bodyMd] }).excluded;

/** A read this recent is reused without asking the database again. */
export const ORIGINAL_MEMO_MS = 60_000;
/** After a failed read, the last good one is used for up to this long. */
export const ORIGINAL_LAST_GOOD_MS = 30 * 60_000;

let lastGood: { at: number; value: StoredOriginal | null } | null = null;

/** Test seam: forget the remembered read. */
export function __resetOriginalMemo(): void {
  lastGood = null;
}

/** The current lead piece, or null (none stored, stale or excluded). */
export async function readLatestOriginal(
  now = Date.now(),
): Promise<StoredOriginal | null> {
  if (!isDbConfigured()) return null;
  const fresh = (o: StoredOriginal | null) =>
    o && now - Date.parse(o.publishedAt) <= ORIGINAL_MAX_AGE_H * 3_600_000 ? o : null;
  if (lastGood && Date.now() - lastGood.at < ORIGINAL_MEMO_MS)
    return fresh(lastGood.value);
  try {
    const o = await dbLatestOriginal("global-markets");
    const value = o && allowed(o) ? o : null;
    lastGood = { at: Date.now(), value };
    return fresh(value);
  } catch (err) {
    // A slow or failed read must not drop the homepage lead (2026-12-01: one
    // load in three showed no Original). Reuse the last good read for a while.
    console.error("[originals] read failed:", err);
    if (lastGood && Date.now() - lastGood.at < ORIGINAL_LAST_GOOD_MS)
      return fresh(lastGood.value);
    return null;
  }
}

/** One Original for its page (any age — existing URLs keep working). */
export async function readOriginal(slug: string): Promise<StoredOriginal | null> {
  if (!isDbConfigured()) return null;
  try {
    const o = await dbOriginalBySlug(slug);
    return o && allowed(o) ? o : null;
  } catch (err) {
    console.error("[originals] read failed:", err);
    return null;
  }
}
