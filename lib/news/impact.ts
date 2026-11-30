import type { ImportanceBreakdown } from "@/lib/curation/rank";
import { COUNTRY_TERMS } from "@/lib/curation/region";
import { MENA_TERMS } from "@/lib/news/mix";
import type { WireCluster } from "@/lib/news/read";

/**
 * Story impact and "Connect the dots" (global repositioning §6.4). PURE and
 * deterministic — decided at the Phase 0 gate: impact comes from the ranking's
 * own inputs (coverage, source tier, regulator/primary source, market move),
 * never from a model, and there is no Bullish/Bearish tag (it reads close to
 * buy/sell language).
 */
export type ImpactLevel = "High" | "Medium" | "Low";

export const IMPACT_HIGH_POINTS = 55;
export const IMPACT_MEDIUM_POINTS = 35;
export const IMPACT_HIGH_MOVE = 3;
export const IMPACT_MEDIUM_MOVE = 1;

function signed(v: number): string {
  return `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(1)}%`;
}

/** PURE: impact level and its one-line reason, from the ranking breakdown. */
export function storyImpact(
  b: ImportanceBreakdown,
  sourceCount: number,
  /** Signed largest move among the story's instruments, when known. */
  signedMove?: number | null,
): { level: ImpactLevel; reason: string } {
  const base = b.factors.reduce((s, f) => s + f.points, 0);
  const move = b.maxMovePct;
  const level: ImpactLevel =
    base >= IMPACT_HIGH_POINTS || move >= IMPACT_HIGH_MOVE
      ? "High"
      : base >= IMPACT_MEDIUM_POINTS || move >= IMPACT_MEDIUM_MOVE
        ? "Medium"
        : "Low";
  const parts = [
    `reported by ${sourceCount} ${sourceCount === 1 ? "source" : "sources"}`,
  ];
  if ((b.factors.find((f) => f.id === "primary")?.score ?? 0) > 0)
    parts.push("including a regulator or primary source");
  if (move > 0)
    parts.push(
      `largest instrument move ${signedMove != null ? signed(signedMove) : `${move.toFixed(1)}%`}`,
    );
  const reason = parts.join(", ");
  return { level, reason: reason.charAt(0).toUpperCase() + reason.slice(1) };
}

/** Entities too broad to link two stories (a country names half the wire). */
const BROAD = new Set(
  [
    ...Object.values(COUNTRY_TERMS).flat(),
    ...MENA_TERMS,
    "GCC",
    "Gulf",
    "US",
    "U.S.",
    "United States",
    "China",
    "Europe",
    "UK",
    "India",
    "Japan",
  ].map((s) => s.toLowerCase()),
);

export interface Dot {
  cluster: WireCluster;
  /** What the two stories share, for the "why linked" line. */
  shared: string[];
}

export const DOTS_SIZE = 3;
export const DOTS_WINDOW_H = 72;

/**
 * PURE: up to DOTS_SIZE recent stories that share specific instruments,
 * entities or a topic with this one — scored 3 per shared ticker, 2 per
 * specific entity, 1 per topic; at least 2 points to count.
 */
export function connectTheDots(
  story: WireCluster,
  wire: readonly WireCluster[],
  now: number = Date.now(),
): Dot[] {
  const ent = new Set(story.entities.filter((e) => !BROAD.has(e.toLowerCase())));
  const tick = new Set(story.tickers);
  const top = new Set(story.topics);
  const scored: { c: WireCluster; score: number; shared: string[] }[] = [];
  for (const c of wire) {
    if (c.slug === story.slug || c.section === "eureka") continue;
    const age = now - Date.parse(c.eventTime);
    if (!(age <= DOTS_WINDOW_H * 3_600_000)) continue;
    const t = c.tickers.filter((x) => tick.has(x));
    const e = c.entities.filter((x) => ent.has(x));
    const p = c.topics.filter((x) => top.has(x));
    const score = 3 * t.length + 2 * e.length + p.length;
    if (score < 2) continue;
    scored.push({
      c,
      score,
      shared: [...t, ...e, ...p.map((x) => x.replace(/_/g, " "))].slice(0, 3),
    });
  }
  return scored
    .sort((a, b) => b.score - a.score || b.c.importanceScore - a.c.importanceScore)
    .slice(0, DOTS_SIZE)
    .map((s) => ({ cluster: s.c, shared: s.shared }));
}
