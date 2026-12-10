import { isGccRegion } from "@/lib/curation/region";
import { MIX_CONFIG, type MixConfig } from "@/lib/news/mix";
import type { WireCluster } from "@/lib/news/read";
import { conflictingHeadline } from "@/lib/news/contradiction";

/**
 * Breaking / Developing banner (global repositioning §5.3). PURE and
 * deterministic — no model decides what is breaking:
 *
 *  - Developing: a story an editor has flagged live (content/editorial.ts).
 *  - Breaking, from the wire (last `breaking.maxAgeHours`):
 *      · a central-bank rate decision (monetary-policy topic + decision wording);
 *      · a Gulf deal whose headline or summary states at least
 *        `gccDealMinUsdBn` billion US dollars (only a stated USD figure counts;
 *        nothing is converted or estimated).
 *  - Breaking, from stored market data:
 *      · a US index tracker (SPY, QQQ) moving at least `indexMovePct`;
 *      · Brent moving at least `oilMovePct` on its latest daily observation.
 *
 * Thresholds live in config/content-mix.json. The banner shows the single
 * highest-priority item, in the order above.
 */
export interface BreakingItem {
  kind: "developing" | "rate" | "deal" | "index" | "oil";
  label: "Breaking" | "Developing";
  text: string;
  href: string;
  /** ISO time the item refers to. */
  at: string;
  /** Provider of a market-move item, e.g. "FRED (EIA)" (Mizaan 2.0, #2). */
  source?: string;
}

export interface MarketMove {
  /** Display label, e.g. "S&P 500 (via SPY)". */
  label: string;
  changePct: number;
  /** ISO time or YYYY-MM-DD of the value. */
  asOf: string;
  href: string;
  /** Max age in hours for this move to still count. */
  maxAgeHours: number;
  /** Provider named beside the figure, e.g. "Finnhub" (Mizaan 2.0, #2). */
  source?: string;
}

const RATE_RE =
  /\b(raises?|hikes?|cuts?|lowers?|holds?|keeps?|leaves?|maintains?|lifts?|trims?)\b[^.]{0,40}\b(interest |policy |key |benchmark )?rates?\b|\brate (decision|cut|hike|rise|increase)\b/i;

const USD_BN_RE =
  /(?:US\$|\$|USD\s?)\s?(\d{1,4}(?:\.\d+)?)\s?(billion|bn)\b|(\d{1,4}(?:\.\d+)?)\s?(billion|bn)\s?(?:US dollars|dollars|USD)\b/i;

const DEAL_TOPICS = ["ipo", "private_equity", "mergers"];

/** PURE: the largest stated US-dollar amount in billions, or null. */
export function statedUsdBillions(text: string): number | null {
  const m = USD_BN_RE.exec(text);
  if (!m) return null;
  const v = Number(m[1] ?? m[3]);
  return Number.isFinite(v) ? v : null;
}

function ageH(iso: string, now: number): number {
  const t = Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso}T00:00:00Z` : iso);
  return Number.isFinite(t) ? (now - t) / 3_600_000 : Infinity;
}

function pct(v: number): string {
  const sign = v > 0 ? "+" : v < 0 ? "−" : "";
  return `${sign}${Math.abs(v).toFixed(1)}%`;
}

export function breakingItem(
  wire: readonly WireCluster[],
  opts: {
    now: number;
    liveSlugs?: ReadonlySet<string>;
    moves?: MarketMove[];
    config?: MixConfig;
    /**
     * Mizaan 2.0 contradiction check (6.3): hold a market-move item when a
     * story of the last 48 hours about the same instrument states the
     * opposite direction.
     */
    holdContradictions?: boolean;
  },
): BreakingItem | null {
  const cfg = (opts.config ?? MIX_CONFIG).breaking;
  const fresh = wire.filter((c) => {
    const a = ageH(c.eventTime, opts.now);
    return a >= -1 && a <= cfg.maxAgeHours;
  });

  const developing = wire.find((c) => opts.liveSlugs?.has(c.slug));
  if (developing)
    return {
      kind: "developing",
      label: "Developing",
      text: developing.title,
      href: `/news/${developing.slug}`,
      at: developing.eventTime,
    };

  const rate = fresh.find(
    (c) =>
      c.topics.includes("monetary_policy") && RATE_RE.test(c.sourceTitle ?? c.title),
  );
  if (rate)
    return {
      kind: "rate",
      label: "Breaking",
      text: rate.title,
      href: `/news/${rate.slug}`,
      at: rate.eventTime,
    };

  for (const m of opts.moves ?? []) {
    if (ageH(m.asOf, opts.now) > m.maxAgeHours) continue;
    const threshold = m.label.startsWith("Brent") ? cfg.oilMovePct : cfg.indexMovePct;
    if (Math.abs(m.changePct) < threshold) continue;
    if (opts.holdContradictions) {
      const recent = wire
        .filter((c) => {
          const a = ageH(c.eventTime, opts.now);
          return a >= -1 && a <= 48;
        })
        .map((c) => c.sourceTitle ?? c.title);
      const conflict = conflictingHeadline(recent, m.label, m.changePct);
      if (conflict) {
        console.warn(
          `[breaking] held "${m.label} ${pct(m.changePct)}": contradicts "${conflict}"`,
        );
        continue;
      }
    }
    return {
      kind: m.label.startsWith("Brent") ? "oil" : "index",
      label: "Breaking",
      text: `${m.label} ${pct(m.changePct)} on its latest move`,
      href: m.href,
      at: m.asOf,
      ...(m.source ? { source: m.source } : {}),
    };
  }

  const deal = fresh.find(
    (c) =>
      isGccRegion(c.region) &&
      c.topics.some((t) => DEAL_TOPICS.includes(t)) &&
      (statedUsdBillions(`${c.sourceTitle ?? c.title} ${c.dek ?? ""}`) ?? 0) >=
        cfg.gccDealMinUsdBn,
  );
  if (deal)
    return {
      kind: "deal",
      label: "Breaking",
      text: deal.title,
      href: `/news/${deal.slug}`,
      at: deal.eventTime,
    };
  return null;
}
