import { z } from "zod";
import raw from "@/config/financial-lead.json";
import type { WireCluster } from "@/lib/news/read";
import { RANKING_CONFIG, type RankingConfig } from "./config";
import { anyOf, DEAL, IPO, statedUsdBn } from "./eventType";
import { rankStories, type RankedStory } from "./rankStories";

/**
 * Financial lead rule (owner request, 2026-12-17). Whenever a reader opens the
 * homepage, the first two or three stories are the most impactful GLOBAL
 * financial news of the moment: a global IPO, a large deal (M&A, a bank or
 * financial-institution merger, a private-equity buyout, a venture round), a
 * blue-chip company's results or other blue-chip company news. Central-bank
 * rate decisions and big market moves fill in only when there are too few of
 * those. Stories centred on India or the Gulf, opinion and ceremonial items
 * never take these places; the rest of the page keeps its existing order.
 *
 * Deterministic, no model: the event classes come from the ranking engine
 * (lib/ranking/eventType.ts) and the regions from lib/ranking/region.ts.
 * Settings live in config/financial-lead.json. PURE.
 */
const Category = z.enum([
  "ipo",
  "deal",
  "financial_institution_deal",
  "earnings",
  "blue_chip",
  "central_bank",
  "market_shock",
  // Owner, 2026-12-20: the best global financial story when none of the
  // categories above qualifies (quiet weekends), so the page still opens global.
  "global",
]);
export type LeadCategory = z.infer<typeof Category>;

const Schema = z.object({
  count: z.number().int().positive(),
  minCount: z.number().int().nonnegative(),
  maxAgeHours: z.number().positive(),
  fallbackMaxAgeHours: z.number().positive(),
  /** Third window, for weekends when global wires are quiet (owner, 2026-12-20). */
  weekendMaxAgeHours: z.number().positive().default(72),
  /** Global stories always first in Top stories, the lead included (owner, 2026-12-20). */
  minGlobalAtTop: z.number().int().nonnegative().default(2),
  minInstitutionDealUsdBn: z.number().nonnegative(),
  categoryWeights: z.record(z.string(), z.number()),
  fallbackWeights: z.record(z.string(), z.number()),
  categoryLabels: z.record(Category, z.string()),
  majorExchanges: z.array(z.string()),
  financialInstitutionWords: z.array(z.string()),
  excludedMarkets: z.array(z.string()),
});
export type FinancialLeadConfig = z.infer<typeof Schema>;
export const FINANCIAL_LEAD_CONFIG: FinancialLeadConfig = Schema.parse(raw);

export interface FinancialLeadPick {
  cluster: WireCluster;
  category: LeadCategory;
  /** "Global · IPO", shown above the card. */
  label: string;
  score: number;
}

const has = (text: string, patterns: RegExp[]) => patterns.some((p) => p.test(text));
// A blank-cheque shell's listing is not a company going public.
const SPAC = /\b(acquisition corp(oration)?|blank[- ]check|SPAC)\b/i;
const MNA =
  /\b(acquir\w+|acquisition|merger|merge[sd]?|takeover|buyout|to buy|buys|bid for)\b/i;

function textOf(c: WireCluster): { head: string; all: string } {
  const head = c.sourceTitle ?? c.title;
  return { head, all: `${head}\n${c.dek ?? ""}` };
}

/** PURE: a story about the Indian market (owner: "not India-centric"). */
export function indiaCentric(c: WireCluster, cfg = FINANCIAL_LEAD_CONFIG): boolean {
  return has(textOf(c).all, anyOf(cfg.excludedMarkets));
}

/**
 * PURE: the lead category of a ranked story, or null when it is not global,
 * high-impact financial news.
 */
export function leadCategory(
  r: RankedStory,
  cfg = FINANCIAL_LEAD_CONFIG,
  ranking: RankingConfig = RANKING_CONFIG,
): LeadCategory | null {
  if (r.pool !== "intl") return null;
  if (r.eventType === "opinion" || r.eventType === "ceremonial") return null;
  if (indiaCentric(r.cluster, cfg)) return null;
  const { head, all } = textOf(r.cluster);
  const blueChip = has(head, anyOf(ranking.topCompanies.global));

  // A global IPO: the engine's major IPO (stated raise at or above the
  // threshold), or an IPO on a major exchange, by a blue chip, or reported by
  // more than one source (Anthropic's listing named no size in most headlines).
  if (
    !SPAC.test(head) &&
    (r.eventType === "major_ipo" || IPO.test(head)) &&
    (r.eventType === "major_ipo" ||
      has(all, anyOf(cfg.majorExchanges)) ||
      blueChip ||
      r.sourceCount >= 2)
  )
    return "ipo";
  // Large M&A, private-equity buyouts and venture rounds above the engine's
  // size thresholds.
  if (r.eventType === "deal") return "deal";
  // A merger or takeover of a bank or other financial institution that
  // matters: a stated size of at least minInstitutionDealUsdBn, a blue chip
  // on either side, or more than one source reporting it. (The first live
  // preview led with two small brokerage and holding-company acquisitions.)
  if (
    MNA.test(head) &&
    DEAL.test(head) &&
    has(head, anyOf(cfg.financialInstitutionWords)) &&
    ((statedUsdBn(all) ?? 0) >= cfg.minInstitutionDealUsdBn ||
      blueChip ||
      r.sourceCount >= 2)
  )
    return "financial_institution_deal";
  if (r.eventType === "earnings_top") return "earnings";
  if (blueChip && r.eventType === "general") return "blue_chip";
  if (r.eventType === "central_bank") return "central_bank";
  if (r.eventType === "market_shock") return "market_shock";
  return null;
}

/**
 * PURE: up to `cfg.count` stories for the top of the homepage, most impactful
 * first. Primary categories (IPO, deals, earnings, blue chips) come before the
 * fallback ones (central banks, market moves), which only fill places the
 * primary ones leave empty. Fresh first: the last `maxAgeHours`; the window
 * widens to `fallbackMaxAgeHours` only when fewer than `minCount` qualify. One
 * story per company. Empty when nothing qualifies (the page is then unchanged).
 */
export function financialLeadPicks(
  pool: readonly WireCluster[],
  opts: {
    now: number;
    sourceKinds?: Readonly<Record<string, string>>;
    config?: FinancialLeadConfig;
    ranking?: RankingConfig;
  },
): FinancialLeadPick[] {
  const cfg = opts.config ?? FINANCIAL_LEAD_CONFIG;
  const ranking = opts.ranking ?? RANKING_CONFIG;
  const ranked = rankStories(
    pool.map((cluster) => ({ cluster, sourceKinds: opts.sourceKinds })),
    opts.now,
    ranking,
  );
  const select = (maxAgeHours: number): FinancialLeadPick[] => {
    const scored: (FinancialLeadPick & { primary: boolean; company: string | null })[] =
      [];
    for (const r of ranked) {
      if (r.ageMinutes > maxAgeHours * 60 || r.ageMinutes < -60) continue;
      const category = leadCategory(r, cfg, ranking);
      if (!category) continue;
      const primary = category in cfg.categoryWeights;
      const weight = primary
        ? cfg.categoryWeights[category]!
        : (cfg.fallbackWeights[category] ?? 0);
      if (weight <= 0) continue;
      scored.push({
        cluster: r.cluster,
        category,
        label: `Global · ${cfg.categoryLabels[category]}`,
        score: weight * r.magnitude * r.authority * r.corroboration * r.decay,
        primary,
        company: r.companyKey,
      });
    }
    const order = (a: (typeof scored)[number], b: (typeof scored)[number]) =>
      Number(b.primary) - Number(a.primary) || b.score - a.score;
    const out: FinancialLeadPick[] = [];
    const companies = new Set<string>();
    for (const s of scored.sort(order)) {
      if (out.length >= cfg.count) break;
      if (s.company && companies.has(s.company)) continue;
      if (s.company) companies.add(s.company);
      out.push({
        cluster: s.cluster,
        category: s.category,
        label: s.label,
        score: s.score,
      });
    }
    return out;
  };
  const picks = select(cfg.maxAgeHours);
  if (picks.length >= cfg.minCount) return picks;
  const wider = select(cfg.fallbackMaxAgeHours);
  if (wider.length >= cfg.minCount) return wider;
  // Weekends (owner, 2026-12-20): global wires are quiet from Friday's US close
  // to Monday while Gulf markets trade on Sunday, so look back further rather
  // than open the page with Gulf news.
  return select(cfg.weekendMaxAgeHours);
}

/**
 * PURE (owner, 2026-12-20): the most important global financial stories, by
 * `score`, for the places the lead picks leave empty, so Top stories always
 * opens with at least `minGlobalAtTop` global stories. Global = the ranking
 * engine's international pool, not India-centric, not opinion or ceremonial;
 * the last `maxAgeHours`, widening to `weekendMaxAgeHours` when too few.
 * One story per company. The caller filters sections and exclusions.
 */
export function globalTopFill(
  pool: readonly WireCluster[],
  opts: {
    now: number;
    need: number;
    score: (c: WireCluster) => number;
    sourceKinds?: Readonly<Record<string, string>>;
    config?: FinancialLeadConfig;
    ranking?: RankingConfig;
  },
): FinancialLeadPick[] {
  const cfg = opts.config ?? FINANCIAL_LEAD_CONFIG;
  if (opts.need <= 0) return [];
  const ranked = rankStories(
    pool.map((cluster) => ({ cluster, sourceKinds: opts.sourceKinds })),
    opts.now,
    opts.ranking ?? RANKING_CONFIG,
  ).filter(
    (r) =>
      r.pool === "intl" &&
      r.eventType !== "opinion" &&
      r.eventType !== "ceremonial" &&
      !indiaCentric(r.cluster, cfg) &&
      r.ageMinutes >= -60,
  );
  const pickWithin = (hours: number) => {
    const out: FinancialLeadPick[] = [];
    const companies = new Set<string>();
    const fresh = ranked
      .filter((r) => r.ageMinutes <= hours * 60)
      .map((r) => ({ r, s: opts.score(r.cluster) }))
      .sort((a, b) => b.s - a.s);
    for (const { r, s } of fresh) {
      if (out.length >= opts.need) break;
      if (r.companyKey && companies.has(r.companyKey)) continue;
      if (r.companyKey) companies.add(r.companyKey);
      out.push({
        cluster: r.cluster,
        category: "global",
        label: `Global · ${cfg.categoryLabels.global ?? "Markets"}`,
        score: s,
      });
    }
    return out;
  };
  for (const h of [cfg.maxAgeHours, cfg.fallbackMaxAgeHours, cfg.weekendMaxAgeHours]) {
    const out = pickWithin(h);
    if (out.length >= opts.need) return out;
    if (h === cfg.weekendMaxAgeHours) return out;
  }
  return [];
}
