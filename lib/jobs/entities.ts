import { classify } from "@/lib/curation/classify";
import { loadSources } from "@/lib/curation/config";
import { isExcluded } from "@/lib/curation/exclusions";
import { isEnglish } from "@/lib/curation/language";
import { dbReadWire, type DbWireRow } from "@/lib/db/queries/wire";
import { upsertStoryEntities, type StoryEntityLinks } from "@/lib/db/queries/entities";
import { extractEntities } from "@/lib/entities/extract";

/**
 * v3 Phase 3 (part B): index the entities of recent stories (called at the end
 * of the cluster job). Idempotent: existing links are kept, new ones added.
 * Excluded and non-English stories are never indexed, so no entity page can
 * list them.
 */
export const ENTITY_SYNC_DAYS = 3;

/** PURE: the links for stored wire rows. */
export function entityLinksFor(
  rows: DbWireRow[],
  sourceRegion: (id: string | null) => string | null,
): StoryEntityLinks[] {
  const out: StoryEntityLinks[] = [];
  for (const r of rows) {
    if (!isEnglish(r.title, r.primaryDek)) continue;
    const texts = [
      r.title,
      r.primaryDek,
      ...r.members.flatMap((m) => [m.headline, m.dek]),
    ];
    if (isExcluded({ texts, sourceRegion: sourceRegion(r.primarySourceId) })) continue;
    // Tickers re-derived from the reports, as the wire does at read time.
    const tickers = [
      ...new Set(r.members.flatMap((m) => classify(m.headline, m.dek).tickers)),
    ];
    const entities = extractEntities({
      headline: r.title,
      dek: r.primaryDek,
      entities: r.entities ?? [],
      tickers,
    });
    if (entities.length > 0)
      out.push({ storySlug: r.slug, title: r.title, eventTime: r.eventTime, entities });
  }
  return out;
}

export async function syncStoryEntities(): Promise<number> {
  const regions = new Map(loadSources().map((s) => [s.id, s.region ?? null]));
  const rows = await dbReadWire(ENTITY_SYNC_DAYS);
  return upsertStoryEntities(
    entityLinksFor(rows, (id) => (id ? (regions.get(id) ?? null) : null)),
  );
}
