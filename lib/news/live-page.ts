import type { ClusterMember, WireCluster } from "@/lib/news/read";

/**
 * v3 Phase 3 (part B, `contentV3`): live coverage pages. A story is
 * "developing" — and its /live page auto-refreshes — while reports are still
 * arriving: an editor flagged it live, or it has at least LIVE_MIN_REPORTS
 * reports and the newest is under LIVE_WINDOW_H hours old. PURE.
 */
export const LIVE_MIN_REPORTS = 3;
export const LIVE_WINDOW_H = 6;
export const LIVE_REFRESH_S = 60;

export function isDeveloping(
  c: Pick<WireCluster, "articleIds">,
  members: Pick<ClusterMember, "publishedAt">[],
  now: number,
  liveIds: ReadonlySet<number> = new Set(),
): boolean {
  if (c.articleIds.some((id) => liveIds.has(id))) return true;
  if (members.length < LIVE_MIN_REPORTS) return false;
  const newest = Math.max(
    ...members.map((m) => Date.parse(m.publishedAt)).filter(Number.isFinite),
  );
  return Number.isFinite(newest) && now - newest <= LIVE_WINDOW_H * 3_600_000;
}

/** PURE: the reports as a timeline, newest first, each once (by link). */
export function timeline<T extends Pick<ClusterMember, "publishedAt" | "url">>(
  members: T[],
): T[] {
  const seen = new Set<string>();
  return [...members]
    .filter((m) => Number.isFinite(Date.parse(m.publishedAt)))
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
    .filter((m) => (seen.has(m.url) ? false : (seen.add(m.url), true)));
}
