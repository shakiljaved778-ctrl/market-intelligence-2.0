import {
  allocate,
  BUCKETS,
  MIX_CONFIG,
  selectMix,
  withinHours,
  type Bucket,
  type Deviation,
  type MixConfig,
} from "@/lib/news/mix";
import type { WireCluster } from "@/lib/news/read";

/**
 * The mix dashboard's numbers (global repositioning §5.2). PURE.
 *
 * Mizaan does not store each rendered homepage, so "actual" is the selection
 * the mix layer makes from the stories of each 24-hour window (what the
 * homepage's top and Latest slots show for that window); "supply" is every
 * eligible story published in the window, before selection.
 */
export const DASHBOARD_SLOTS = 18; // 10 top slots + 8 Latest

export interface MixWindowReport {
  label: string;
  days: number;
  supply: Record<Bucket, number>;
  actual: Record<Bucket, number>;
  target: Record<Bucket, number>;
  deviations: (Deviation & { day: string })[];
}

const zero = (): Record<Bucket, number> =>
  Object.fromEntries(BUCKETS.map((b) => [b, 0])) as Record<Bucket, number>;

export function mixReport(
  wire: readonly WireCluster[],
  now: number,
  days: number,
  config: MixConfig = MIX_CONFIG,
): MixWindowReport {
  const eligible = wire.filter((c) => c.section !== "eureka");
  const supply = zero();
  const actual = zero();
  const target = zero();
  const deviations: MixWindowReport["deviations"] = [];
  for (let d = 0; d < days; d++) {
    const end = now - d * 86_400_000;
    const pool = withinHours(eligible, 24, end).filter(
      (c) => Date.parse(c.eventTime) <= end,
    );
    const r = selectMix(pool, DASHBOARD_SLOTS, { config });
    for (const c of pool) supply[r.bucketOf.get(c) ?? "global"] += 1;
    const t = allocate(DASHBOARD_SLOTS, config.shares);
    for (const b of BUCKETS) {
      actual[b] += r.actual[b];
      target[b] += t[b];
    }
    const day = new Date(end).toISOString().slice(0, 10);
    for (const dev of r.deviations) deviations.push({ ...dev, day });
  }
  return {
    label: days === 1 ? "Last 24 hours" : `Last ${days} days`,
    days,
    supply,
    actual,
    target,
    deviations,
  };
}

export function share(counts: Record<Bucket, number>, b: Bucket): number {
  const total = BUCKETS.reduce((s, k) => s + counts[k], 0);
  return total === 0 ? 0 : (counts[b] / total) * 100;
}
