import { titleSimilarity } from "@/lib/curation/dedupe";
import type { WireCluster } from "@/lib/news/read";

/**
 * Same-event merge (Mizaan 2.0, master prompt 5.5). PURE. Two stories are one
 * event when they share a primary entity, have the same event type (first
 * topic), fall within 48 hours of each other and their headlines are at least
 * 60% alike. The stronger story (first in the ranked list) keeps its card and
 * takes the other's sources, so the card shows "N sources"; the merged story
 * stays stored and reachable by its own link.
 */
export const MERGE_WINDOW_H = 48;
export const MERGE_SIMILARITY = 0.6;

export function sameEvent(a: WireCluster, b: WireCluster): boolean {
  const ea = new Set((a.entities ?? []).map((e) => e.toLowerCase()));
  const sharedEntity = (b.entities ?? []).some((e) => ea.has(e.toLowerCase()));
  if (!sharedEntity) return false;
  const ta = a.topics?.[0];
  if (!ta || ta !== b.topics?.[0]) return false;
  const gap = Math.abs(Date.parse(a.eventTime) - Date.parse(b.eventTime)) / 3_600_000;
  if (!Number.isFinite(gap) || gap > MERGE_WINDOW_H) return false;
  return (
    titleSimilarity(a.sourceTitle ?? a.title, b.sourceTitle ?? b.title) >=
    MERGE_SIMILARITY
  );
}

/** Merge ranked stories that report the same event; returns the kept list. */
export function mergeSameEvents<T extends { cluster: WireCluster }>(ranked: T[]): T[] {
  const kept: T[] = [];
  for (const item of ranked) {
    const host = kept.find((k) => sameEvent(k.cluster, item.cluster));
    if (!host) {
      kept.push(item);
      continue;
    }
    const sourceIds = [
      ...new Set([...host.cluster.sourceIds, ...item.cluster.sourceIds]),
    ];
    host.cluster = {
      ...host.cluster,
      sourceIds,
      sourceCount: sourceIds.length,
      articleIds: [
        ...new Set([...host.cluster.articleIds, ...item.cluster.articleIds]),
      ],
      tickers: [...new Set([...host.cluster.tickers, ...item.cluster.tickers])],
    };
  }
  return kept;
}
