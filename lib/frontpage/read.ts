import { readBrief } from "@/lib/brief/store";
import { buildFiveThings, type FiveThings } from "@/lib/brief/five-things";
import type { MizaanBrief } from "@/lib/brief/mizaan-brief";
import { titleSimilarity } from "@/lib/curation/dedupe";
import { getSnapshot } from "@/lib/db/queries/snapshots";
import { readCluster } from "@/lib/news/read";
import { readStack, type BuiltStack } from "@/lib/ranking/stack";
import type { RankedStory } from "@/lib/ranking/rankStories";

/**
 * Front page v2: everything the Lead Stack needs, from stored data only
 * (stack from KV/Postgres, briefs and 5 Things from the snapshots table).
 */
export interface FrontPageData {
  stack: BuiltStack;
  briefs: Map<string, MizaanBrief>;
  /** Distinct sources among the reports that are about the story. */
  sources: Map<string, number>;
  five: FiveThings;
}

/** Reports in a stored group that are really about the story (an upstream
 * group can carry unrelated items, e.g. separate SEC filings). */
async function relatedSourceCount(s: RankedStory): Promise<number> {
  const detail = await readCluster(s.cluster.slug);
  if (!detail) return s.sourceCount;
  const title = s.cluster.sourceTitle ?? s.cluster.title;
  const related = detail.members
    .map((m) => ({ m, sim: titleSimilarity(title, m.headline) }))
    .sort((a, b) => b.sim - a.sim)
    .filter((x, i) => i === 0 || x.sim >= 0.2);
  return Math.max(1, new Set(related.map((x) => x.m.sourceName)).size);
}

export async function readFrontPage(now = Date.now()): Promise<FrontPageData> {
  const stack = await readStack();
  const stories = [
    ...stack.slots.flatMap((s) => (s.kind === "story" ? [s.story] : [])),
    ...(stack.breaking ? [stack.breaking] : []),
  ];
  const briefs = new Map<string, MizaanBrief>();
  const sources = new Map<string, number>();
  await Promise.all(
    stories.map(async (s) => {
      if (s.kind === "news") {
        const b = await readBrief(s.cluster.slug).catch(() => null);
        if (b) briefs.set(s.cluster.slug, b);
        sources.set(
          s.cluster.slug,
          await relatedSourceCount(s).catch(() => s.sourceCount),
        );
      }
    }),
  );
  const stored = await getSnapshot<FiveThings>("frontpage:five-things").catch(
    () => null,
  );
  const five = stored?.payload ?? buildFiveThings(stack.ranked, briefs, now);
  return { stack, briefs, sources, five };
}
