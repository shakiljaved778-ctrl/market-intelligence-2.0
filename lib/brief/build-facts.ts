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
  const members = detail?.members ?? [];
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
    title: c.sourceTitle ?? c.title,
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
