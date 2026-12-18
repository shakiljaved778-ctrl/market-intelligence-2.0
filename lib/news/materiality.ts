import EDITORIAL from "@/config/m2-editorial.json";
import { gccEntitiesIn } from "@/content/gcc-aliases";
import { isLargeCapTicker } from "@/content/us-large-caps";
import { isGccRegion } from "@/lib/curation/region";
import { labelHolds } from "@/lib/news/labels";
import type { WireCluster } from "@/lib/news/read";

/**
 * Materiality score 0–100 (Mizaan 2.0, master prompt 5.1). PURE and
 * deterministic — a new layer beside the existing importance score, which
 * stays stored and visible on the methodology page.
 *
 *   Market move of linked instruments   30  |move| against the instrument's
 *                                           typical daily move; twice the
 *                                           typical move scores in full
 *   Issuer size or policy scope         25  central bank 25, sovereign 22,
 *                                           top global / top GCC company 20,
 *                                           other listed company 10
 *   Independent sources                 20  1 = 5, 2 = 12, 3+ = 20
 *   GCC relevance                       15  a named GCC entity, GCC listing,
 *                                           oil and gas, the dollar peg or a
 *                                           sovereign fund
 *   Freshness                           10  linear decay over 24 hours
 */
export interface MaterialityContext {
  now: number;
  /** Latest signed % move per ticker (stored quotes). */
  moves?: ReadonlyMap<string, number>;
  /** Typical absolute daily % move per ticker (20-day average), when known. */
  typicalMove?: ReadonlyMap<string, number>;
}

export interface Materiality {
  score: number;
  parts: { move: number; scope: number; sources: number; gcc: number; fresh: number };
}

/** A typical daily move for a share when no 20-day history is stored. */
export const DEFAULT_TYPICAL_MOVE = 1.5;

const CENTRAL_BANK =
  /\b(fed|federal reserve|fomc|ecb|european central bank|bank of england|bank of japan|central bank|sama|cbuae|pboc|people's bank of china|reserve bank|rbi|snb|swiss national bank)\b/i;
const POLICY =
  /\b(rates?|policy|decision|hike|cut|holds?|basis points|bps|inflation target)\b/i;
const SOVEREIGN =
  /\b(budget|deficit|sovereign|treasury|finance ministry|ministry of finance|government bonds?|debt ceiling|credit rating|imf|world bank)\b/i;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function materiality(c: WireCluster, ctx: MaterialityContext): Materiality {
  const text = `${c.sourceTitle ?? c.title} ${c.dek ?? ""}`;
  const tickers = c.tickers ?? [];
  const gcc = gccEntitiesIn(text);

  // 1. Market move (30).
  let move = 0;
  for (const t of tickers) {
    const m = ctx.moves?.get(t);
    if (m === undefined || !Number.isFinite(m)) continue;
    const typical = Math.max(ctx.typicalMove?.get(t) ?? DEFAULT_TYPICAL_MOVE, 0.25);
    move = Math.max(move, clamp(Math.abs(m) / (2 * typical), 0, 1) * 30);
  }

  // 2. Issuer size or policy scope (25).
  const topics = c.topics ?? [];
  let scope = 0;
  if (
    (topics.includes("monetary_policy") || CENTRAL_BANK.test(text)) &&
    POLICY.test(text)
  )
    scope = 25;
  else if (gcc.some((g) => g.kind === "sovereign") || SOVEREIGN.test(text)) scope = 22;
  else if (
    tickers.some((t) => isLargeCapTicker(t)) ||
    gcc.some((g) => g.kind === "company")
  )
    scope = 20;
  else if (tickers.length > 0) scope = 10;

  // 3. Independent sources (20).
  const n = c.sourceCount ?? 0;
  const sources = n >= 3 ? 20 : n === 2 ? 12 : n === 1 ? 5 : 0;

  // 4. GCC relevance (15).
  // The Federal Reserve's decisions reach the Gulf through the dollar pegs.
  const fedPolicy = /\b(fed|federal reserve|fomc)\b/i.test(text) && POLICY.test(text);
  const gccPart =
    gcc.length > 0 || isGccRegion(c.region) || labelHolds("gulf", text) || fedPolicy
      ? 15
      : 0;

  // 5. Freshness (10): linear over 24 hours.
  const t = Date.parse(c.eventTime);
  const ageH = Number.isFinite(t) ? (ctx.now - t) / 3_600_000 : Infinity;
  const fresh = clamp(10 * (1 - ageH / 24), 0, 10);

  const parts = {
    move: Math.round(move),
    scope,
    sources,
    gcc: gccPart,
    fresh: Math.round(fresh),
  };
  return {
    score: clamp(Math.round(move + scope + sources + gccPart + fresh), 0, 100),
    parts,
  };
}

/** Gates (5.2), from config/m2-editorial.json (owner-tunable). */
export const TOP_STORY_MIN: number = EDITORIAL.topStoryMin;
export const BREAKING_MIN: number = EDITORIAL.breakingMin;
