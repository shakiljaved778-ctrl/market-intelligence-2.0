import { liveEditorialIds } from "@/content/editorial";
import { readSeries } from "@/lib/economy/read";
import { getQuotes } from "@/lib/market/service";
import {
  breakingItem,
  breakingStoryM2,
  type BreakingItem,
  type MarketMove,
} from "@/lib/news/breaking";
import { materiality } from "@/lib/news/materiality";
import type { WireCluster } from "@/lib/news/read";
import { flag } from "@/lib/flags";

/** The banner's inputs (editor-flagged live stories, stored market moves) and its item. */
export async function readBreaking(
  clusters: WireCluster[],
  now: number,
): Promise<BreakingItem | null> {
  if (flag("m2Ws2")) return readBreakingM2(clusters, now);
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

/** Mizaan 2.0 (5.2): an editor's Developing story first, else a story that meets the Breaking gate. */
async function readBreakingM2(
  clusters: WireCluster[],
  now: number,
): Promise<BreakingItem | null> {
  const liveIds = liveEditorialIds(now);
  const developing = clusters.find((c) => c.articleIds.some((id) => liveIds.has(id)));
  if (developing)
    return {
      kind: "developing",
      label: "Developing",
      text: developing.title,
      href: `/news/${developing.slug}`,
      at: developing.eventTime,
    };
  try {
    const recent = clusters
      .filter((c) => (c.sourceCount ?? 0) >= 2 && (c.tickers ?? []).length > 0)
      .slice(0, 30);
    const symbols = [...new Set(recent.flatMap((c) => c.tickers))];
    if (symbols.length === 0) return null;
    const quotes = await getQuotes(symbols);
    const moves = new Map<string, { changePct: number; asOf: string }>();
    const pct = new Map<string, number>();
    for (const [sym, q] of quotes) {
      if (!q.value || !q.asOf || q.demo) continue;
      moves.set(sym, { changePct: q.value.changePct, asOf: q.asOf });
      pct.set(sym, q.value.changePct);
    }
    return breakingStoryM2(recent, {
      now,
      moves,
      score: (c) => materiality(c, { now, moves: pct }).score,
    });
  } catch (err) {
    console.error("[breaking] m2 read failed:", err);
    return null;
  }
}
