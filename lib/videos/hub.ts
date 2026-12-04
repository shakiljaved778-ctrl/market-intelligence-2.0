import { entitySlug } from "@/lib/entities/extract";
import type { VideoChannel } from "./channels";
import type { OfficialPlaylist } from "./playlists";

/**
 * v3 Phase 5 (`videoV3`): the video hub's rails, story-to-video links and
 * structured data. PURE. Videos are references to official YouTube uploads;
 * nothing is hosted or edited by Mizaan.
 */
export const VIDEO_RAILS = [
  { id: "central_banks", label: "Central banks" },
  { id: "gulf", label: "Gulf markets" },
  { id: "markets", label: "Markets and exchanges" },
  { id: "institutions", label: "Global institutions" },
] as const;
export type RailId = (typeof VIDEO_RAILS)[number]["id"];

export interface HubVideo {
  videoId: string;
  channel: string;
  channelName: string;
  title: string;
  publishedAt: string;
  thumbnailUrl: string;
}

export interface HubRail<V> {
  id: RailId;
  label: string;
  videos: V[];
  playlists: OfficialPlaylist[];
}

/** PURE: stored videos and channel playlists grouped into the hub's rails; empty rails dropped. */
export function hubRails<V extends Pick<HubVideo, "channel">>(
  channels: readonly VideoChannel[],
  videos: readonly V[],
  playlists: readonly OfficialPlaylist[],
  perRail = 6,
): HubRail<V>[] {
  const categoryOf = new Map(channels.map((c) => [c.id, c.category ?? "institutions"]));
  return VIDEO_RAILS.map((r) => ({
    id: r.id,
    label: r.label,
    videos: videos.filter((v) => categoryOf.get(v.channel) === r.id).slice(0, perRail),
    playlists: playlists.filter((p) => categoryOf.get(p.id) === r.id),
  })).filter((r) => r.videos.length > 0 || r.playlists.length > 0);
}

/** A video is linked to a story only within this many days of it. */
export const STORY_VIDEO_WINDOW_DAYS = 3;

/**
 * PURE: official videos about a story — from a channel whose institution the
 * story names, published within STORY_VIDEO_WINDOW_DAYS of it. Needs dated
 * videos (YouTube Data API); playlist cards carry no date, so they never link.
 */
export function videosForStory<V extends Pick<HubVideo, "channel" | "publishedAt">>(
  storyEntitySlugs: readonly string[],
  storyTime: string,
  channels: readonly VideoChannel[],
  videos: readonly V[],
  max = 2,
): V[] {
  const wanted = new Set(storyEntitySlugs);
  const linked = new Set(
    channels
      .filter((c) => c.entity && wanted.has(entitySlug(c.entity)))
      .map((c) => c.id),
  );
  if (linked.size === 0) return [];
  const t = Date.parse(storyTime);
  const win = STORY_VIDEO_WINDOW_DAYS * 86_400_000;
  return videos
    .filter((v) => linked.has(v.channel))
    .filter((v) => Math.abs(Date.parse(v.publishedAt) - t) <= win)
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .slice(0, max);
}

/** PURE: schema.org VideoObject list for videos with a known upload date. */
export function videoListLd(
  videos: readonly HubVideo[],
): Record<string, unknown> | null {
  if (videos.length === 0) return null;
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: videos.map((v, i) => ({
      "@type": "ListItem",
      position: i + 1,
      item: {
        "@type": "VideoObject",
        name: v.title,
        thumbnailUrl: v.thumbnailUrl,
        uploadDate: v.publishedAt,
        embedUrl: `https://www.youtube.com/embed/${v.videoId}`,
        contentUrl: `https://www.youtube.com/watch?v=${v.videoId}`,
        publisher: { "@type": "Organization", name: v.channelName },
      },
    })),
  };
}
