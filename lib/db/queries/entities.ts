import { and, desc, eq, inArray, lt } from "drizzle-orm";
import { dbRead, getDb } from "@/lib/db/client";
import { entities, storyEntities } from "@/lib/db/schema";
import type { Entity } from "@/lib/entities/extract";

/**
 * v3 Phase 3 (part B): the entity index (lib/db/schema.ts `entities`,
 * `story_entities`). Writes are idempotent upserts; reads never throw — a
 * missing table (migration not applied) reads as empty.
 */
export interface StoryEntityLinks {
  storySlug: string;
  title: string;
  eventTime: string;
  entities: Entity[];
}

export async function upsertStoryEntities(list: StoryEntityLinks[]): Promise<number> {
  const db = getDb();
  if (!db || list.length === 0) return 0;
  const byEntity = new Map<string, Entity>();
  for (const s of list) for (const e of s.entities) byEntity.set(e.slug, e);
  if (byEntity.size > 0)
    await db
      .insert(entities)
      .values(
        [...byEntity.values()].map((e) => ({
          slug: e.slug,
          name: e.name,
          kind: e.kind,
          ticker: e.ticker,
        })),
      )
      .onConflictDoNothing();
  const links = list.flatMap((s) =>
    s.entities.map((e) => ({
      storySlug: s.storySlug,
      entitySlug: e.slug,
      title: s.title,
      eventTime: new Date(s.eventTime),
    })),
  );
  // Insert in chunks so one run never builds an oversized statement.
  for (let i = 0; i < links.length; i += 500) {
    const chunk = links.slice(i, i + 500);
    await db.insert(storyEntities).values(chunk).onConflictDoNothing();
  }
  return links.length;
}

export interface StoredEntity {
  slug: string;
  name: string;
  kind: string;
  ticker: string | null;
}

export async function dbEntity(slug: string): Promise<StoredEntity | null> {
  const db = getDb();
  if (!db) return null;
  try {
    const rows = await dbRead("dbEntity", () =>
      db.select().from(entities).where(eq(entities.slug, slug)).limit(1),
    );
    return rows[0] ?? null;
  } catch {
    return null;
  }
}

export interface EntityStory {
  storySlug: string;
  title: string;
  eventTime: string;
}

/** Newest-first stories linked to an entity, optionally older than `before`. */
export async function dbStoriesForEntity(
  slug: string,
  limit = 60,
  before?: Date,
): Promise<EntityStory[]> {
  const db = getDb();
  if (!db) return [];
  try {
    const rows = await dbRead("dbStoriesForEntity", () =>
      db
        .select({
          storySlug: storyEntities.storySlug,
          title: storyEntities.title,
          eventTime: storyEntities.eventTime,
        })
        .from(storyEntities)
        .where(
          before
            ? and(
                eq(storyEntities.entitySlug, slug),
                lt(storyEntities.eventTime, before),
              )
            : eq(storyEntities.entitySlug, slug),
        )
        .orderBy(desc(storyEntities.eventTime))
        .limit(limit),
    );
    return rows.map((r) => ({ ...r, eventTime: r.eventTime.toISOString() }));
  } catch {
    return [];
  }
}

/** The entities linked to these stories (for "More on" chips). */
export async function dbEntitiesForStories(
  storySlugs: string[],
): Promise<Map<string, StoredEntity[]>> {
  const out = new Map<string, StoredEntity[]>();
  const db = getDb();
  if (!db || storySlugs.length === 0) return out;
  try {
    const rows = await dbRead("dbEntitiesForStories", () =>
      db
        .select({
          storySlug: storyEntities.storySlug,
          slug: entities.slug,
          name: entities.name,
          kind: entities.kind,
          ticker: entities.ticker,
        })
        .from(storyEntities)
        .innerJoin(entities, eq(entities.slug, storyEntities.entitySlug))
        .where(inArray(storyEntities.storySlug, storySlugs)),
    );
    for (const r of rows) {
      const list = out.get(r.storySlug) ?? [];
      list.push({ slug: r.slug, name: r.name, kind: r.kind, ticker: r.ticker });
      out.set(r.storySlug, list);
    }
  } catch {
    // Empty: the page shows no chips.
  }
  return out;
}
