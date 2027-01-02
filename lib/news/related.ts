import { loadEntities } from "@/lib/curation/config";
import type { WireCluster } from "@/lib/news/read";

/**
 * Upgrade audit 3.2.8 (2027-01-02): a gold-price story listed horse racing and
 * basketball as related because all three name Qatar. A country, or the
 * region-wide `gcc` topic, is where a story happened, not what it is about, so
 * neither makes two stories related.
 */
const BROAD_TOPICS = new Set(["gcc"]);
let countries: Set<string> | null = null;
function isCountry(name: string): boolean {
  countries ??= new Set(
    loadEntities()
      .filter((e) => e.kind === "country")
      .map((e) => e.name.toLowerCase()),
  );
  return countries.has(name.toLowerCase());
}

/**
 * Related stories (Mizaan 2.0, audit #23). PURE. Related means: the same
 * entity first, then the same ticker, then the same sector (shared topic),
 * newest first within each tier. A story that shares none of these is not
 * related, so an SEC enforcement story no longer sits under an oil story just
 * because both are "Markets".
 */
export function relatedStories(
  current: WireCluster,
  pool: readonly WireCluster[],
  n = 4,
): WireCluster[] {
  const ents = new Set(
    (current.entities ?? []).map((e) => e.toLowerCase()).filter((e) => !isCountry(e)),
  );
  const ticks = new Set(current.tickers ?? []);
  const topics = new Set((current.topics ?? []).filter((t) => !BROAD_TOPICS.has(t)));
  const tier = (c: WireCluster): number => {
    if ((c.entities ?? []).some((e) => ents.has(e.toLowerCase()))) return 3;
    if ((c.tickers ?? []).some((t) => ticks.has(t))) return 2;
    if ((c.topics ?? []).some((t) => topics.has(t))) return 1;
    return 0;
  };
  const seen = new Set<string>([current.slug]);
  return pool
    .filter((c) => !seen.has(c.slug) && seen.add(c.slug))
    .map((c) => ({ c, tier: tier(c), t: Date.parse(c.eventTime) || 0 }))
    .filter((x) => x.tier > 0)
    .sort((a, b) => b.tier - a.tier || b.t - a.t)
    .slice(0, n)
    .map((x) => x.c);
}
