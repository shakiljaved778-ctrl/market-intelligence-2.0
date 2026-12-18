/**
 * Time limit for one feed request (owner approval, 2026-12-10). On 10 Dec the
 * QNA feeds took 6–8 minutes to answer, pushing the news pull past its 10-minute
 * limit so the whole cycle was lost. A slow feed now counts as one failed
 * source. FEED_TIMEOUT_MS (default 20000) sets it; "0" turns it off.
 */
export function feedTimeoutMs(): number {
  const raw = process.env.FEED_TIMEOUT_MS?.trim();
  const v = raw === undefined || raw === "" ? 20_000 : Number(raw);
  return Number.isFinite(v) && v >= 0 ? v : 20_000;
}
export function feedTimeout(): { signal?: AbortSignal } {
  const ms = feedTimeoutMs();
  return ms > 0 ? { signal: AbortSignal.timeout(ms) } : {};
}
