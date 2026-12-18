/**
 * Front page enhancement 6.6 (m3Video): the homepage's three video places.
 * A video is shown only with its real title, channel, date and thumbnail,
 * published in the last 14 days, and each place comes from a different
 * channel. Fewer qualify → fewer places; none → no video slot. PURE.
 */
export const VIDEO_SLOT_MAX_AGE_DAYS = 14;
export const VIDEO_SLOTS = 3;
/** Titles that are a list's name, not a video's ("Latest videos"). */
const GENERIC =
  /^(latest (videos|uploads)|videos?|uploads|untitled|private video|deleted video)$/i;

export function videoSlots<
  T extends {
    channel: string;
    title: string;
    publishedAt: string;
    thumbnailUrl: string;
    videoId: string;
  },
>(newestFirst: readonly T[], now: number, n = VIDEO_SLOTS): T[] {
  const since = now - VIDEO_SLOT_MAX_AGE_DAYS * 86_400_000;
  const out: T[] = [];
  const channels = new Set<string>();
  for (const v of newestFirst) {
    if (out.length >= n) break;
    const t = Date.parse(v.publishedAt);
    if (!Number.isFinite(t) || t < since || t > now + 3_600_000) continue;
    if (!v.title.trim() || GENERIC.test(v.title.trim())) continue;
    if (!v.thumbnailUrl || !v.videoId) continue;
    if (channels.has(v.channel)) continue;
    channels.add(v.channel);
    out.push(v);
  }
  return out;
}
