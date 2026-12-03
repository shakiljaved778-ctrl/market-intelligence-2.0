import { eq } from "drizzle-orm";
import { dbRead, getDb } from "@/lib/db/client";
import { snapshots } from "@/lib/db/schema";

/**
 * Durable copies of job outputs (v3 Phase 1, L8): see `snapshots` in
 * lib/db/schema.ts. Writes replace the key's row; reads never throw — a
 * missing table (migration not yet applied) or an unreachable database reads
 * as "no copy", so the page shows its empty state.
 */
export async function putSnapshot(
  key: string,
  payload: unknown,
  fetchedAt: Date,
): Promise<boolean> {
  const db = getDb();
  if (!db) return false;
  try {
    await db
      .insert(snapshots)
      .values({ key, payload, fetchedAt })
      .onConflictDoUpdate({ target: snapshots.key, set: { payload, fetchedAt } });
    return true;
  } catch (err) {
    console.error(`[snapshots] write ${key} failed:`, err);
    return false;
  }
}

export async function getSnapshot<T>(
  key: string,
): Promise<{ payload: T; fetchedAt: string } | null> {
  const db = getDb();
  if (!db) return null;
  try {
    const rows = await dbRead(`snapshot:${key}`, () =>
      db.select().from(snapshots).where(eq(snapshots.key, key)).limit(1),
    );
    const r = rows[0];
    return r ? { payload: r.payload as T, fetchedAt: r.fetchedAt.toISOString() } : null;
  } catch (err) {
    console.error(`[snapshots] read ${key} failed:`, err);
    return null;
  }
}
