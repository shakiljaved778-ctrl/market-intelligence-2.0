import { getSnapshot, putSnapshot } from "@/lib/db/queries/snapshots";
import { factsHash, type BriefFacts } from "./facts";
import type { MizaanBrief } from "./mizaan-brief";

/**
 * Stored Mizaan Briefs, one per story, in the existing `snapshots` table
 * (key "brief:<slug>"; no new table). A brief is redone only when its facts
 * change (a new report, a moved price), so the free Groq tier is not drained.
 */
interface Stored {
  brief: MizaanBrief;
  factsHash: string;
}

const key = (slug: string) => `brief:${slug}`;

export async function readBrief(slug: string): Promise<MizaanBrief | null> {
  return (await getSnapshot<Stored>(key(slug)))?.payload.brief ?? null;
}

/** True when a stored brief exists for these exact facts. */
export async function briefIsCurrent(f: BriefFacts): Promise<boolean> {
  const s = await getSnapshot<Stored>(key(f.slug));
  return s?.payload.factsHash === factsHash(f);
}

export async function storeBrief(f: BriefFacts, brief: MizaanBrief): Promise<boolean> {
  return putSnapshot(key(f.slug), { brief, factsHash: factsHash(f) }, new Date());
}
