import { describe, expect, it } from "vitest";
import { hubRails, videoListLd, videosForStory } from "./hub";
import type { VideoChannel } from "./channels";

const ch = (
  id: string,
  category: VideoChannel["category"],
  entity?: string,
): VideoChannel =>
  ({
    id,
    name: id,
    category,
    entity,
    expect_titles: [id],
    license_note: "official channel",
    active: true,
  }) as VideoChannel;
const channels = [
  ch("federal-reserve", "central_banks", "Federal Reserve"),
  ch("qse", "gulf"),
  ch("imf", "institutions", "International Monetary Fund"),
];
const v = (
  channel: string,
  publishedAt: string,
  videoId = `${channel}-${publishedAt}`,
) => ({
  videoId,
  channel,
  channelName: channel,
  title: `${channel} video`,
  publishedAt,
  thumbnailUrl: "https://i.ytimg.com/vi/x/hqdefault.jpg",
});

describe("video hub (v3 Phase 5)", () => {
  it("groups videos and playlists into rails, dropping empty ones", () => {
    const rails = hubRails(
      channels,
      [v("federal-reserve", "2026-12-03T10:00:00Z")],
      [{ id: "qse", name: "QSE", listId: "UUx" }],
    );
    expect(rails.map((r) => r.id)).toEqual(["central_banks", "gulf"]);
  });

  it("links a video to a story naming its institution, within three days only", () => {
    const vids = [
      v("federal-reserve", "2026-12-02T18:00:00Z"),
      v("federal-reserve", "2026-11-20T18:00:00Z"),
      v("imf", "2026-12-03T09:00:00Z"),
    ];
    const got = videosForStory(
      ["federal-reserve"],
      "2026-12-03T12:00:00Z",
      channels,
      vids,
    );
    expect(got.map((x) => x.publishedAt)).toEqual(["2026-12-02T18:00:00Z"]);
    expect(videosForStory(["qatar"], "2026-12-03T12:00:00Z", channels, vids)).toEqual(
      [],
    );
  });

  it("structured data only for dated videos", () => {
    expect(videoListLd([])).toBeNull();
    const ld = videoListLd([v("imf", "2026-12-03T09:00:00Z", "abc")])!;
    expect(JSON.stringify(ld)).toContain('"uploadDate":"2026-12-03T09:00:00Z"');
    expect(JSON.stringify(ld)).toContain("youtube.com/embed/abc");
  });
});
