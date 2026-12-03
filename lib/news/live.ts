import type { WireCluster } from "@/lib/news/read";
import { selectMix, type MixConfig } from "@/lib/news/mix";

/**
 * The homepage's Live news ticker (owner request, 2026-11-19). PURE: from the
 * ranked wire to the headlines the ticker scrolls.
 *
 *  1. Stories carrying a current editorial entry flagged `live`
 *     (content/editorial.ts) lead, in rank order.
 *  2. Then the newest stories from the last LIVE_MAX_AGE_H hours.
 *  3. At most LIVE_TICKER_SIZE items, each story once. With nothing fresh the
 *     ticker is omitted — it never shows an old story as live.
 */
export const LIVE_TICKER_SIZE = 8;
export const LIVE_MAX_AGE_H = 12;

export interface LiveItem {
  cluster: WireCluster;
  /** True for an editor-flagged live story. */
  flagged: boolean;
}

/** Below this many items the ticker does not loop (v3 L3): a short loop repeats every few seconds. */
export const LIVE_MIN_LOOP = 5;

/** PURE: a headline reduced to its words, for spotting the same story twice. */
export function headlineKey(title: string): string {
  return title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function liveTicker(
  ranked: WireCluster[],
  liveIds: ReadonlySet<number>,
  now: number = Date.now(),
  /** Global repositioning (Phase 3): the unflagged headlines follow the mix. */
  mix?: MixConfig,
  /**
   * v3 L3 (`trustV3`): stories already shown above the fold are skipped, and
   * a story appears once even when two clusters share a report or a headline.
   */
  opts: { exclude?: ReadonlySet<string> } = {},
): LiveItem[] {
  const strict = opts.exclude !== undefined;
  const out: LiveItem[] = [];
  const seen = new Set<string>();
  const usedArticles = new Set<number>();
  const usedHeadlines = new Set<string>();
  const duplicate = (c: WireCluster) =>
    strict &&
    (opts.exclude!.has(c.slug) ||
      c.articleIds.some((id) => usedArticles.has(id)) ||
      usedHeadlines.has(headlineKey(c.title)));
  const take = (c: WireCluster, flagged: boolean) => {
    out.push({ cluster: c, flagged });
    seen.add(c.slug);
    for (const id of c.articleIds) usedArticles.add(id);
    usedHeadlines.add(headlineKey(c.title));
  };
  for (const c of ranked) {
    if (out.length >= LIVE_TICKER_SIZE) break;
    if (c.articleIds.some((id) => liveIds.has(id)) && !duplicate(c)) take(c, true);
  }
  const fresh = ranked
    .filter((c) => !seen.has(c.slug) && c.section !== "eureka" && !duplicate(c))
    .map((c) => ({ c, t: Date.parse(c.eventTime) }))
    .filter(({ t }) => Number.isFinite(t) && t <= now + 3_600_000)
    .filter(({ t }) => now - t <= LIVE_MAX_AGE_H * 3_600_000)
    .sort((a, b) => b.t - a.t);
  const rest = mix
    ? selectMix(
        fresh.map(({ c }) => c),
        LIVE_TICKER_SIZE - out.length,
        { config: mix, order: "newest" },
      ).picks
    : fresh.map(({ c }) => c);
  for (const c of rest) {
    if (out.length >= LIVE_TICKER_SIZE) break;
    if (duplicate(c)) continue;
    take(c, false);
  }
  return out;
}
