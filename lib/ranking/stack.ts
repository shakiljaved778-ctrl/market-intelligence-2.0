import overridesFile from "@/config/stack-overrides.json";
import { cacheGet, cachePut } from "@/lib/cache/swr";
import { demoNow } from "@/lib/demo/clock";
import { isDemoMode } from "@/lib/demo/mode";
import { loadSources } from "@/lib/curation/config";
import { isFinancialSection } from "@/lib/curation/section";
import { listAnalyses } from "@/lib/news/analyses";
import { readWire, type WireCluster } from "@/lib/news/read";
import { composeStack, type LeadStack, type StackOverride } from "./compose";
import { RANKING_CONFIG } from "./config";
import { rankStories, type RankedStory } from "./rankStories";

/**
 * Front page v2: the Lead Stack built from stored stories. Reads Postgres
 * only (no vendor call), cached in KV for config.stack.cacheSeconds (10 min)
 * so the homepage never waits on ranking. Stories pass the same exclusions as
 * every other list (readWire applies them: QCB, Qatar politics, non-English).
 */
export interface StackFill extends RankedStory {
  fillLabel: "Analysis" | "Week Ahead";
  href: string;
}

const CACHE_KEY = "frontpage:stack:v1";

/** Now — or, in the demo build, the demo wire's own clock (lib/demo/clock.ts). */
function stackNow(): number {
  return isDemoMode() ? demoNow().getTime() : Date.now();
}

let sourceKinds: Record<string, string> | null = null;
function kinds(): Record<string, string> {
  if (!sourceKinds)
    sourceKinds = Object.fromEntries(
      loadSources().map((s) => [s.id, s.tier ?? "outlet"]),
    );
  return sourceKinds;
}

/** Editor overrides (config/stack-overrides.json; the admin route comes in Phase 5). */
export function storedOverrides(): StackOverride[] {
  return (overridesFile.overrides ?? []) as StackOverride[];
}

/** Finance and economy stories only: the stack never leads with sport or culture. */
export function stackCandidates(wire: readonly WireCluster[]): WireCluster[] {
  return wire.filter((c) => isFinancialSection(c.section));
}

async function fillPieces(now: number): Promise<StackFill[]> {
  const pieces = await listAnalyses(12);
  const ranked = rankStories(
    pieces.map((a) => ({
      kind: "analysis" as const,
      cluster: {
        slug: `analysis:${a.slug}`,
        title: a.title,
        sourceTitle: a.title,
        dek: a.takeaways[0] ?? null,
        region: "GLOBAL",
        section: "markets",
        entities: [],
        topics: [],
        tickers: [],
        sourceIds: a.sources.map((s, i) => `analysis-src-${i}-${s.source}`),
        sourceCount: a.sources.length || 1,
        articleIds: [],
        eventTime: a.createdAt,
        importanceScore: 0,
      } as unknown as WireCluster,
    })),
    now,
  );
  return ranked.map((r) => ({
    ...r,
    fillLabel: /\bweek ahead\b/i.test(r.cluster.title) ? "Week Ahead" : "Analysis",
    href: `/analysis/${r.cluster.slug.replace(/^analysis:/, "")}`,
  }));
}

export interface BuiltStack extends LeadStack {
  computedAt: string;
  /** Every candidate with its score (for the preview and the methodology page). */
  ranked: RankedStory[];
}

/** Compute the stack now (no cache). */
export async function computeStack(now = stackNow()): Promise<BuiltStack> {
  const wire = stackCandidates(await readWire());
  const ranked = rankStories(
    wire.map((cluster) => ({ cluster, sourceKinds: kinds() })),
    now,
  );
  const stack = composeStack(ranked, {
    now,
    overrides: storedOverrides(),
    fill: await fillPieces(now),
  });
  return { ...stack, computedAt: new Date(now).toISOString(), ranked };
}

/** The stack, from KV when fresh (10 minutes), else computed and stored. */
export async function readStack(): Promise<BuiltStack> {
  const hit = await cacheGet<BuiltStack>(CACHE_KEY);
  if (hit) return hit;
  const built = await computeStack();
  // Kept small in KV: the slots, plus the top of the ranked list (5 Things).
  const slim = { ...built, ranked: built.ranked.slice(0, 30) };
  await cachePut(CACHE_KEY, RANKING_CONFIG.stack.cacheSeconds, slim);
  return slim;
}
