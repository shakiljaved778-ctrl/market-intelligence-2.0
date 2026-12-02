import { withinHeadlineLimit } from "@/lib/news/headline";
import {
  clustersNeedingShortTitle,
  setClusterShortTitle,
} from "@/lib/db/queries/headlines";
import { HEADLINES_PER_CALL, shortenHeadlines } from "@/lib/providers/groq-headline";
import { isGroqConfigured } from "@/lib/providers/groq";

/**
 * Short headlines for stories whose source headline breaks the rule (owner
 * decision, 2026-12-01). One Groq call per cluster run, most important stories
 * of the last week first, so the backlog clears within a few runs. Additive
 * and self-contained: a failure never stops the cluster job.
 */
export async function headlineTask(): Promise<string> {
  if (!isGroqConfigured()) return "skipped (no Groq key)";
  // Read extra rows: the length pre-filter lets some already-short titles in.
  const candidates = (await clustersNeedingShortTitle(HEADLINES_PER_CALL * 3)).filter(
    (c) => !withinHeadlineLimit(c.title),
  );
  const batch = candidates.slice(0, HEADLINES_PER_CALL);
  if (batch.length === 0) return "nothing to shorten";
  const res = await shortenHeadlines(batch);
  if (!res) return `Groq unavailable; ${batch.length} waiting`;
  let made = 0;
  for (const [i, c] of batch.entries()) {
    const h = res.headlines[i] ?? null;
    await setClusterShortTitle(c.slug, h, c.title);
    if (h) made += 1;
  }
  return `${made} of ${batch.length} shortened (${res.model}); ${batch.length - made} kept trimmed`;
}
