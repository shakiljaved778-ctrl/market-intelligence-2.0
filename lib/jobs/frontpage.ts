import { factsFor } from "@/lib/brief/build-facts";
import {
  buildFiveThings,
  editionBoundary,
  type FiveThings,
} from "@/lib/brief/five-things";
import { generateMizaanBrief, type MizaanBrief } from "@/lib/brief/mizaan-brief";
import { briefIsCurrent, readBrief, storeBrief } from "@/lib/brief/store";
import { getSnapshot, putSnapshot } from "@/lib/db/queries/snapshots";
import { computeStack } from "@/lib/ranking/stack";

/**
 * Front page v2, Phase 2 (run from the cluster job, flag frontPageBriefs):
 * 1. a Mizaan Brief for each Lead Stack story whose facts changed (at most 6
 *    Groq calls a run, through the existing client's pacing and limits);
 * 2. "5 Things to Know" when a new edition is due (07:00 / 16:30 Doha).
 * Writes only to the `snapshots` table.
 */
export const FIVE_THINGS_KEY = "frontpage:five-things";

export async function frontPageTask(now = Date.now()): Promise<string> {
  const stack = await computeStack(now);
  const stories = stack.slots.flatMap((s) =>
    s.kind === "story" && s.story.kind === "news" ? [s.story] : [],
  );
  let made = 0;
  let ai = 0;
  for (const story of stories) {
    const facts = await factsFor(story);
    if (await briefIsCurrent(facts)) continue;
    const brief = await generateMizaanBrief(facts);
    if (await storeBrief(facts, brief)) {
      made += 1;
      if (brief.kind === "ai") ai += 1;
      else
        console.log(
          `[frontpage] extractive brief for ${story.cluster.slug}: ${brief.issues.join("; ")}`,
        );
    }
  }

  const stored = await getSnapshot<FiveThings>(FIVE_THINGS_KEY);
  const due = editionBoundary(now).at;
  let five = "kept";
  if (!stored || Date.parse(stored.payload.editionAt) < due) {
    const briefs = new Map<string, MizaanBrief>();
    for (const s of stack.ranked.slice(0, 12)) {
      const b = await readBrief(s.cluster.slug);
      if (b) briefs.set(s.cluster.slug, b);
    }
    const list = buildFiveThings(stack.ranked, briefs, now);
    five = (await putSnapshot(FIVE_THINGS_KEY, list, new Date(now)))
      ? `new ${list.label} edition`
      : "write failed";
  }
  return `${stories.length} stack stories, ${made} briefs written (${ai} AI, ${made - ai} extractive); 5 Things: ${five}`;
}
