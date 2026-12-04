/**
 * v3 Phase 7B (`distV3`, brief §12.1 "IndexNow ping on publish"): which story
 * URLs to send to IndexNow after a cluster run. PURE.
 *
 * Input is the read-time wire (`readWire`), so only stories readers can see
 * are sent: the editorial exclusions and the English-only rule already apply.
 * A story is sent once — `sent` remembers slugs (with the time sent) for a
 * week, kept in the `snapshots` table between runs.
 */
export const INDEXNOW_SENT_KEY = "indexnow:sent";
export const INDEXNOW_WINDOW_H = 2;
export const INDEXNOW_KEEP_DAYS = 7;
export const INDEXNOW_MAX_PER_RUN = 100;

export type SentLog = Record<string, string>;

/** PURE: new, visible stories from the last few hours that were not sent yet. */
export function storiesToPing(
  wire: readonly { slug: string; eventTime: string }[],
  sent: SentLog,
  now: number,
  windowH = INDEXNOW_WINDOW_H,
  max = INDEXNOW_MAX_PER_RUN,
): string[] {
  const since = now - windowH * 3_600_000;
  const out: string[] = [];
  for (const c of wire) {
    const t = Date.parse(c.eventTime);
    if (!Number.isFinite(t) || t < since || t > now + 3_600_000) continue;
    if (sent[c.slug]) continue;
    out.push(c.slug);
    if (out.length >= max) break;
  }
  return out;
}

/** PURE: the log with these slugs added and entries older than a week dropped. */
export function updatedSentLog(
  sent: SentLog,
  slugs: readonly string[],
  now: number,
  keepDays = INDEXNOW_KEEP_DAYS,
): SentLog {
  const cutoff = now - keepDays * 86_400_000;
  const out: SentLog = {};
  for (const [slug, at] of Object.entries(sent)) {
    if (Date.parse(at) >= cutoff) out[slug] = at;
  }
  const stamp = new Date(now).toISOString();
  for (const s of slugs) out[s] = stamp;
  return out;
}
