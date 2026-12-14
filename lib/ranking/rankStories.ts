import { titleSimilarity } from "@/lib/curation/dedupe";
import type { WireCluster } from "@/lib/news/read";
import { RANKING_CONFIG, type EventType, type RankingConfig } from "./config";
import { classifyEvent } from "./eventType";
import { classifyRegion, type Pool } from "./region";

/**
 * Front page v2, A1–A2: score every story and collapse reports of one event.
 * PURE and deterministic (no model, no I/O).
 *
 *   score = eventWeight × magnitude × sourceAuthority × corroboration × recencyDecay
 */

export interface RankInput {
  cluster: WireCluster;
  /** "analysis" decays with the 12-hour half-life; news with 6 hours. */
  kind?: "news" | "analysis";
  /** Source id → tier ("regulator" | "primary" | "wire" | "outlet"). */
  sourceKinds?: Readonly<Record<string, string>>;
}

export interface RankedStory {
  cluster: WireCluster;
  kind: "news" | "analysis";
  pool: Pool;
  eventType: EventType;
  eventWeight: number;
  magnitude: number;
  authority: number;
  corroboration: number;
  decay: number;
  score: number;
  /** Distinct sources across the merged cluster ("Reported by N sources"). */
  sourceCount: number;
  /** The company a card is about (first ticker), for the one-per-company cap. */
  companyKey: string | null;
  ageMinutes: number;
}

const round = (v: number, dp = 3) => Math.round(v * 10 ** dp) / 10 ** dp;

/** Tier1 = 1.2 (regulators, primary sources, top wires), tier2 = 1.0, tier3 = 0.7. */
export function sourceAuthority(
  sourceIds: readonly string[],
  sourceKinds: Readonly<Record<string, string>>,
  cfg: RankingConfig,
): number {
  const sa = cfg.sourceAuthority;
  const one = (id: string): number => {
    if (sa.tier3SourcePatterns.some((p) => id.toLowerCase().includes(p)))
      return sa.tier3;
    const tier = sa.tierBySourceKind[sourceKinds[id] ?? "outlet"] ?? "tier2";
    return sa[tier];
  };
  // The best source sets the authority: a Fed statement reported by an
  // outlet and by the Fed itself is a tier-1 event.
  return sourceIds.length ? Math.max(...sourceIds.map(one)) : sa.tier2;
}

export function corroboration(sourceCount: number, cfg: RankingConfig): number {
  const c = cfg.corroboration;
  return Math.min(c.cap, 1 + c.perExtraSource * Math.max(0, sourceCount - 1));
}

export function recencyDecay(
  ageMinutes: number,
  kind: "news" | "analysis",
  cfg: RankingConfig,
): number {
  const half = cfg.halfLifeHours[kind] * 60;
  return Math.pow(0.5, Math.max(0, ageMinutes) / half);
}

function scoreOne(input: RankInput, now: number, cfg: RankingConfig): RankedStory {
  const c = input.cluster;
  const kind = input.kind ?? "news";
  const title = c.sourceTitle ?? c.title;
  const pool = classifyRegion(title, c.dek, c.region);
  const ev = classifyEvent(title, c.dek, pool === "me", cfg);
  const eventWeight =
    ev.type === "opinion" || ev.type === "ceremonial"
      ? 0
      : (cfg.eventWeights[ev.type] ?? cfg.eventWeights.general);
  const sourceIds = c.sourceIds ?? [];
  const sourceCount = Math.max(c.sourceCount ?? 1, new Set(sourceIds).size, 1);
  const authority = sourceAuthority(sourceIds, input.sourceKinds ?? {}, cfg);
  const corr = corroboration(sourceCount, cfg);
  const ageMinutes = Math.max(0, (now - Date.parse(c.eventTime)) / 60_000);
  const decay = recencyDecay(Number.isFinite(ageMinutes) ? ageMinutes : 1e9, kind, cfg);
  return {
    cluster: c,
    kind,
    pool,
    eventType: ev.type,
    eventWeight,
    magnitude: ev.magnitude,
    authority,
    corroboration: round(corr),
    decay: round(decay, 4),
    score: round(eventWeight * ev.magnitude * authority * corr * decay, 2),
    sourceCount,
    companyKey: c.tickers?.[0]?.toUpperCase() ?? null,
    ageMinutes: Math.round(ageMinutes),
  };
}

const leadWord = (t: string) => t.trim().split(/\s+/)[0]?.toLowerCase() ?? "";

function shareEntity(a: WireCluster, b: WireCluster): boolean {
  const ea = new Set(
    [...(a.entities ?? []), ...(a.tickers ?? [])].map((e) => e.toLowerCase()),
  );
  return [...(b.entities ?? []), ...(b.tickers ?? [])].some((e) =>
    ea.has(e.toLowerCase()),
  );
}

/**
 * A2: one event, one card. Same entity + same event type within the window,
 * or (fallback) headlines at least 60% alike within the window. The stronger
 * story keeps the card and takes the others' sources.
 */
export function clusterRanked(
  ranked: RankedStory[],
  cfg: RankingConfig,
): RankedStory[] {
  const kept: RankedStory[] = [];
  for (const s of ranked) {
    const host = kept.find((k) => {
      const gapH =
        Math.abs(Date.parse(k.cluster.eventTime) - Date.parse(s.cluster.eventTime)) /
        3_600_000;
      if (!(gapH <= cfg.clustering.windowHours)) return false;
      if (
        k.eventType === s.eventType &&
        k.eventType !== "general" &&
        shareEntity(k.cluster, s.cluster)
      )
        return true;
      const ta = k.cluster.sourceTitle ?? k.cluster.title;
      const tb = s.cluster.sourceTitle ?? s.cluster.title;
      if (titleSimilarity(ta, tb) < cfg.clustering.titleSimilarity) return false;
      // Look-alike headlines about different actors ("Fed cuts rates by 25bp"
      // / "ECB cuts rates by 25bp") are different events: the fallback also
      // needs a shared entity, or — with no entities tagged — the same lead word.
      const tagged =
        (k.cluster.entities?.length ?? 0) > 0 && (s.cluster.entities?.length ?? 0) > 0;
      return tagged ? shareEntity(k.cluster, s.cluster) : leadWord(ta) === leadWord(tb);
    });
    if (!host) {
      kept.push({ ...s });
      continue;
    }
    const ids = [
      ...new Set([...(host.cluster.sourceIds ?? []), ...(s.cluster.sourceIds ?? [])]),
    ];
    host.sourceCount = ids.length > 0 ? ids.length : host.sourceCount + s.sourceCount;
    const corr = corroboration(host.sourceCount, cfg);
    host.score = round((host.score / host.corroboration) * corr, 2);
    host.corroboration = round(corr);
    host.cluster = { ...host.cluster, sourceIds: ids, sourceCount: host.sourceCount };
  }
  return kept;
}

/** Score, cluster and sort (highest first). */
export function rankStories(
  stories: readonly RankInput[],
  now: number,
  cfg: RankingConfig = RANKING_CONFIG,
): RankedStory[] {
  const scored = stories
    .map((s) => scoreOne(s, now, cfg))
    .sort((a, b) => b.score - a.score);
  return clusterRanked(scored, cfg).sort((a, b) => b.score - a.score);
}
