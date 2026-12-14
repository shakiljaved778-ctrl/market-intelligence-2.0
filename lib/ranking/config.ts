import { z } from "zod";
import raw from "@/config/ranking.json";

/**
 * Front page v2 (Lead Stack): the tunable weights in config/ranking.json,
 * validated once at load. Edit the JSON, not the code.
 */
const EventType = z.enum([
  "central_bank",
  "opec",
  "fiscal",
  "macro_print",
  "major_ipo",
  "market_shock",
  "deal",
  "earnings_top",
  "regulatory",
  "general",
]);
export type EventType = z.infer<typeof EventType> | "opinion" | "ceremonial";

const Schema = z.object({
  eventWeights: z.record(EventType, z.number().min(0).max(100)),
  excludedEventTypes: z.array(z.string()),
  centralBanks: z.array(z.string()),
  regulators: z.array(z.string()),
  gccExchanges: z.array(z.string()),
  topCompanies: z.object({ global: z.array(z.string()), gcc: z.array(z.string()) }),
  deals: z.object({
    mnaMinUsdBn: z.number(),
    peBuyoutMinUsdBn: z.number(),
    vcRoundMinUsdBn: z.number(),
    vcRoundMinUsdBnMiddleEast: z.number(),
    ipoMajorMinUsdBn: z.number(),
  }),
  marketShock: z.object({ indexMovePct: z.number(), commodityMovePct: z.number() }),
  magnitude: z.object({ min: z.number(), max: z.number(), default: z.number() }),
  sourceAuthority: z.object({
    tier1: z.number(),
    tier2: z.number(),
    tier3: z.number(),
    tierBySourceKind: z.record(z.string(), z.enum(["tier1", "tier2", "tier3"])),
    tier3SourcePatterns: z.array(z.string()),
  }),
  corroboration: z.object({ perExtraSource: z.number(), cap: z.number() }),
  halfLifeHours: z.object({
    news: z.number().positive(),
    analysis: z.number().positive(),
  }),
  clustering: z.object({ windowHours: z.number(), titleSimilarity: z.number() }),
  stack: z.object({
    slots: z.array(z.enum(["intl", "me"])).length(6),
    heroMinEventWeight: z.number(),
    minScore: z.number(),
    maxPerEventType: z.number().int().positive(),
    /** Event types the per-type cap does not count ("general" news). */
    capExemptEventTypes: z.array(z.string()).default([]),
    maxPerCompany: z.number().int().positive(),
    breakingMinEventWeight: z.number(),
    breakingMaxAgeMinutes: z.number(),
    upcomingLeadHours: z.number(),
    cacheSeconds: z.number().int().positive(),
  }),
});

export type RankingConfig = z.infer<typeof Schema>;

export const RANKING_CONFIG: RankingConfig = Schema.parse(raw);
