import { titleSimilarity } from "@/lib/curation/dedupe";
import { getQuotes } from "@/lib/market/service";
import { readCluster } from "@/lib/news/read";
import type { RankedStory } from "@/lib/ranking/rankStories";
import type { BriefFacts } from "./facts";

/**
 * The facts for a stack story: its reports (headline, summary, source, link,
 * time) and the stored quotes of its instruments. Reads stored data only.
 */
export async function factsFor(story: RankedStory): Promise<BriefFacts> {
  const c = story.cluster;
  const detail = await readCluster(c.slug);
  // Only the reports about this story, closest headline first: a stored
  // group can carry unrelated items (e.g. separate SEC filings), which must
  // neither feed the brief nor lead the extractive summary.
  const title = c.sourceTitle ?? c.title;
  const members = (detail?.members ?? [])
    .map((m) => ({ m, sim: titleSimilarity(title, m.headline) }))
    .sort((a, b) => b.sim - a.sim)
    .filter((x, i) => i === 0 || x.sim >= 0.2)
    .map((x) => x.m);
  const tickers = (c.tickers ?? []).slice(0, 4);
  const quotes = tickers.length ? await getQuotes(tickers) : new Map();
  const markets = tickers.flatMap((t) => {
    const q = quotes.get(t);
    return q?.value && q.source && q.asOf
      ? [
          {
            symbol: t,
            priceUsd: q.value.priceUsd,
            changePct: q.value.changePct,
            provider: q.source,
            asOf: q.asOf,
          },
        ]
      : [];
  });
  return {
    slug: c.slug,
    title,
    eventTime: c.eventTime,
    region: story.pool,
    sources: members.slice(0, 8).map((m) => ({
      name: m.sourceName,
      url: m.url,
      headline: m.headline,
      dek: m.dek,
      publishedAt: m.publishedAt,
    })),
    markets,
  };
}
