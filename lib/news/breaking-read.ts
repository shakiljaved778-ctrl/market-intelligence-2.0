import { liveEditorialIds } from "@/content/editorial";
import { readSeries } from "@/lib/economy/read";
import { getQuotes } from "@/lib/market/service";
import { breakingItem, type BreakingItem, type MarketMove } from "@/lib/news/breaking";
import type { WireCluster } from "@/lib/news/read";
import { flag } from "@/lib/flags";

/** The banner's inputs (editor-flagged live stories, stored market moves) and its item. */
export async function readBreaking(
  clusters: WireCluster[],
  now: number,
): Promise<BreakingItem | null> {
  const liveIds = liveEditorialIds(now);
  const liveSlugs = new Set(
    clusters
      .filter((c) => c.articleIds.some((id) => liveIds.has(id)))
      .map((c) => c.slug),
  );
  const moves: MarketMove[] = [];
  try {
    const [quotes, brent] = await Promise.all([
      getQuotes(["SPY", "QQQ"]),
      readSeries("FRED:DCOILBRENTEU").catch(() => null),
    ]);
    for (const [sym, label] of [
      ["SPY", "S&P 500 (via SPY)"],
      ["QQQ", "Nasdaq 100 (via QQQ)"],
    ] as const) {
      const q = quotes.get(sym);
      if (q?.value && q.asOf && !q.demo)
        moves.push({
          label,
          changePct: q.value.changePct,
          asOf: q.asOf,
          href: "/markets",
          maxAgeHours: 12,
          ...(q.source ? { source: q.source } : {}),
        });
    }
    const obs = brent?.observations ?? [];
    const last = obs.at(-1);
    const prev = obs.at(-2);
    if (brent && !brent.demo && last && prev && prev.value !== 0)
      moves.push({
        label: "Brent crude",
        changePct: ((last.value - prev.value) / prev.value) * 100,
        asOf: last.date,
        href: "/markets",
        maxAgeHours: 96,
        source: "FRED (EIA)",
      });
  } catch (err) {
    console.error("[breaking] market read failed:", err);
  }
  return breakingItem(clusters, {
    now,
    liveSlugs,
    moves,
    holdContradictions: flag("m2Ws1"),
  });
}
