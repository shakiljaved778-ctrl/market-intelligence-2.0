/**
 * v3 Phase 6 B1 (`layoutV3`): "Your watchlist in the news" — the ranked
 * stories that name a reader's symbols. PURE: takes the already-filtered wire
 * (`readWire` applies the editorial exclusions and the English-only rule), so
 * nothing excluded can appear here.
 */
export const WATCHLIST_NEWS_MAX = 8;
/** Older stories are left out: a watchlist rail is about what is happening now. */
export const WATCHLIST_NEWS_MAX_AGE_DAYS = 14;

export interface WatchlistStory {
  slug: string;
  title: string;
  section: string;
  eventTime: string;
  sourceCount: number;
  /** The reader's symbols this story names, in watchlist order. */
  matched: string[];
}

interface WireLike {
  slug: string;
  title: string;
  section: string;
  eventTime: string;
  sourceCount: number;
  tickers: string[];
}

/** Stories naming any watched symbol from the last 14 days, in wire (ranked) order, capped. */
export function storiesForWatchlist(
  wire: readonly WireLike[],
  symbols: readonly string[],
  max: number = WATCHLIST_NEWS_MAX,
  now: Date = new Date(),
): WatchlistStory[] {
  const want = symbols.map((s) => s.toUpperCase());
  const oldest = now.getTime() - WATCHLIST_NEWS_MAX_AGE_DAYS * 86_400_000;
  const out: WatchlistStory[] = [];
  for (const c of wire) {
    const when = Date.parse(c.eventTime);
    if (!Number.isFinite(when) || when < oldest) continue;
    const have = new Set(c.tickers.map((t) => t.toUpperCase()));
    const matched = want.filter((s) => have.has(s));
    if (matched.length === 0) continue;
    out.push({
      slug: c.slug,
      title: c.title,
      section: c.section,
      eventTime: c.eventTime,
      sourceCount: c.sourceCount,
      matched,
    });
    if (out.length >= max) break;
  }
  return out;
}
